// FLORE QG · Demandes d'accès : une seule boîte pour tous les espaces (13/12/2026)
// Exposants, partenaires et équipe laissent leur adresse sur la page de connexion de leur espace (table demandes_acces) ;
// les candidatures bénévoles, Club Influence et presse suivent la même logique. Un clic : l'accès s'ouvre et le code
// de connexion part à cette adresse (signInWithOtp, client séparé : la session du Dashboard n'est jamais touchée).
// Rien ne part tout seul : chaque code est envoyé au clic d'un membre qui a l'écriture sur la rubrique.
(function () {
  'use strict';
  var api = window.FLORE_API, UI = window.FLORE_UI, C = window.FLORE_CONFIG;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function toast(m, type) { if (UI && UI.toast) UI.toast(m, { type: type }); else if (window.QG) QG.toast(m); }
  // ------------------------------------------------------------ Adresses mal tapées (21/12/2026)
  // Seulement des domaines de messagerie certainement faux (gmail.fr, gmial.com, hotmail.con…), jamais un domaine qui peut
  // exister (orange.fr, laposte.net, free.fr, wanadoo.fr, sfr.fr, outlook.fr, hotmail.fr, yahoo.fr, orange.com, laposte.fr…).
  // Copie identique de FLORE_ADRESSE dans flore-exposants/assets/demande-acces.js : changer les deux ensemble.
  var FLORE_ADRESSE = window.FLORE_ADRESSE || (function () {
    var FAUX = {}, FOURNIS = ['gmail.com', 'hotmail.com', 'hotmail.fr', 'outlook.com', 'outlook.fr', 'live.com', 'live.fr', 'yahoo.com', 'yahoo.fr',
      'icloud.com', 'orange.fr', 'wanadoo.fr', 'laposte.net', 'free.fr', 'sfr.fr', 'msn.com', 'aol.com'];
    function ajouter(bon, liste) { liste.split(' ').forEach(function (d) { if (d && d !== bon && FOURNIS.indexOf(d) < 0) FAUX[d] = bon; }); }
    ajouter('gmail.com', 'gmial.com gmal.com gmaill.com gamil.com gmai.com gmil.com gnail.com gmali.com gmaio.com gmsil.com gmaul.com gmail.fr gmail.net gmail.co gmail.c gmail.co.fr gmial.fr gmai.fr gamil.fr');
    ajouter('hotmail.com', 'hotmial.com hotmal.com hotmai.com hotmil.com hotmaill.com hotamil.com homail.com hotnail.com hormail.com htmail.com hotmsil.com');
    ajouter('hotmail.fr', 'hotmial.fr hotmal.fr hotmai.fr hotmil.fr hotmaill.fr hotamil.fr homail.fr hotnail.fr hormail.fr htmail.fr hotmsil.fr');
    ajouter('outlook.com', 'outlok.com outloo.com outllok.com outook.com oulook.com otlook.com outlookk.com outlool.com');
    ajouter('outlook.fr', 'outlok.fr outloo.fr outllok.fr outook.fr oulook.fr otlook.fr outlool.fr');
    ajouter('yahoo.com', 'yaho.com yahooo.com yhoo.com yhaoo.com yahou.com');
    ajouter('yahoo.fr', 'yaho.fr yahooo.fr yhoo.fr yhaoo.fr yahou.fr');
    ajouter('icloud.com', 'icloud.fr icloud.net iclou.com icoud.com iclod.com icluod.com icould.com iclould.com icloude.com');
    ajouter('orange.fr', 'orage.fr ornage.fr oragne.fr ornge.fr');
    ajouter('wanadoo.fr', 'wanado.fr wanadou.fr wannadoo.fr wanaddo.fr');
    ajouter('laposte.net', 'lapost.net lapsote.net lapostte.net');
    // Fin d'adresse mal tapée chez un fournisseur connu : gmail.con, orange.frr, laposte.ne…
    var FIN = { com: 'con cmo ocm vom xom cpm coom comm clm cim col cm om', fr: 'frr fe ft rf fd', net: 'ne nte met bet nett' };
    FOURNIS.forEach(function (d) { var i = d.lastIndexOf('.'), base = d.slice(0, i); FIN[d.slice(i + 1)].split(' ').forEach(function (x) { if (!FAUX[base + '.' + x]) FAUX[base + '.' + x] = d; }); });
    // Une seule lettre de travers dans le nom d'un grand fournisseur, même fin d'adresse (hotmaim.com, gmqil.com, outlool.fr…) (22/12/2026).
    // Seulement les noms de 5 lettres ou plus, jamais un vrai fournisseur voisin (mail.com, ymail.com, email.com…), et rien si deux fournisseurs sont possibles.
    var VRAIS = ['mail.com', 'ymail.com', 'email.com', 'cloud.com', 'orange.com', 'laposte.fr', 'gmx.com', 'gmx.fr'];
    function unePres(a, b) { // une lettre changée, ajoutée, retirée, ou deux lettres voisines inversées
      if (a === b || Math.abs(a.length - b.length) > 1) return false;
      var i = 0; while (i < a.length && a[i] === b[i]) i++;
      if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
      return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
    }
    function proche(dom) {
      var j = dom.lastIndexOf('.');
      if (j < 1 || VRAIS.indexOf(dom) >= 0 || FOURNIS.indexOf(dom) >= 0) return null;
      var base = dom.slice(0, j), fin = dom.slice(j), trouve = null;
      for (var k = 0; k < FOURNIS.length; k++) {
        var f = FOURNIS[k], fj = f.lastIndexOf('.'), fb = f.slice(0, fj);
        if (fb.length < 5 || f.slice(fj) !== fin || !unePres(base, fb)) continue;
        if (trouve && trouve !== f) return null;
        trouve = f;
      }
      return trouve;
    }
    function suggestion(email) {
      var e = String(email || '').trim().toLowerCase().replace(/\.+$/, ''), i = e.lastIndexOf('@');
      if (i < 1) return null;
      var dom = e.slice(i + 1), bon = FAUX[dom] || proche(dom);
      if (!bon && /,/.test(dom)) { var v = dom.replace(/,/g, '.'); bon = FAUX[v] || (FOURNIS.indexOf(v) >= 0 ? v : null); }
      return bon ? { tape: dom, domaine: bon, email: e.slice(0, i + 1) + bon } : null;
    }
    return { suggestion: suggestion, grandPublic: function (dom) { return FOURNIS.indexOf(dom) >= 0 || !!FAUX[dom] || !!proche(dom); } };
  })();
  window.FLORE_ADRESSE = FLORE_ADRESSE;
  function suggestion(email) { return FLORE_ADRESSE.suggestion(email); }
  function gareAdresse(email) { var sg = suggestion(email); return sg ? ' Attention\u00a0: «\u00a0' + sg.tape + '\u00a0» est sans doute une faute de frappe (adresse probable\u00a0: ' + sg.email + '), le code risque de ne jamais arriver.' : ''; }
  var LIVRAISON = 'Le mail n\'a pas pu être livré à cette adresse. Vérifiez-la (faute de frappe, par exemple gmail.fr au lieu de gmail.com).';
  function erreurTexte(e) {
    var m = (e && (e.message || e.error_description)) || '';
    if (/error sending .*e-?mail|recipient address rejected|does not accept mail/i.test(m)) return LIVRAISON;
    if (/permission|42501/i.test(m)) return 'Action non autorisée.';
    if (/fetch|network|Failed/i.test(m)) return 'Connexion impossible. Réessayez dans un instant.';
    return m && m.length < 200 && !/violates|constraint|syntax/.test(m) ? m : 'L\'action n\'a pas abouti.';
  }
  function quand(d) {
    if (!d) return '';
    var x = new Date(d), h = new Date(); h.setHours(0, 0, 0, 0);
    var j = Math.ceil((h.getTime() - x.getTime()) / 864e5);
    if (j < 1) return 'aujourd\'hui ' + x.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    if (j < 2) return 'hier';
    return x.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  }

  // ------------------------------------------------------------ Envoi du code (commun à tout le Dashboard)
  var envoyeur = null;
  window.FLORE_CODE = {
    envoyer: async function (email) {
      if (!email) throw new Error('Aucune adresse.');
      if (!envoyeur) {
        if (!(C && window.supabase)) throw new Error('Envoi impossible ici.');
        envoyeur = window.supabase.createClient(C.supabaseUrl, C.supabaseAnonKey, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'flore-envoi-code' } });
      }
      var r = await envoyeur.auth.signInWithOtp({ email: String(email).trim().toLowerCase(), options: { shouldCreateUser: true } });
      if (r.error) {
        // Domaine qui refuse le courrier (par exemple « gmail.fr ») : Supabase répond « Error sending confirmation email »
        if (/error sending .*e-?mail|recipient address rejected|does not accept mail/i.test(r.error.message || '')) {
          var sg = suggestion(email);
          throw new Error(sg ? 'Le mail n\'a pas pu être livré\u00a0: «\u00a0' + sg.tape + '\u00a0» est sans doute une faute de frappe. Adresse probable\u00a0: ' + sg.email + '.' : LIVRAISON);
        }
        if (/not.*reconnue|403|signup|not allowed/i.test(r.error.message || '')) throw new Error('Adresse pas encore reconnue par la base : l\'espace est peut-être fermé.');
        if (/rate|seconds/i.test(r.error.message || '')) throw new Error('Un code vient déjà de partir. Réessayez dans une minute.');
        throw r.error;
      }
    }
  };

  // ------------------------------------------------------------ Les espaces
  var BASE = 'https://espace.flore-festival.fr/';
  var ESP = {
    exposant:   { titre: 'Exposant', groupe: 'exposants', rub: 'exposants', url: BASE, cls: 'dm-t-expo', col: 'ouverture_exposants' },
    partenaire: { titre: 'Partenaire', groupe: 'partenaires', rub: 'partenaires', url: BASE + 'partenaire/', cls: 'dm-t-part' },
    equipe:     { titre: 'Équipe', groupe: 'equipe', rub: 'equipes', url: BASE + 'benevole/', cls: 'dm-t-equipe', col: 'benevole_espace_ouvert' },
    benevole:   { titre: 'Candidature bénévole', groupe: 'equipe', rub: 'equipes', url: BASE + 'benevole/', cls: 'dm-t-equipe', col: 'benevole_espace_ouvert' },
    club:       { titre: 'Club Influence', groupe: 'club', rub: 'club', url: BASE + 'club/', cls: 'dm-t-club', col: 'club_espace_ouvert' },
    presse:     { titre: 'Presse', groupe: 'presse', rub: 'presse', url: BASE + 'presse/', cls: 'dm-t-presse', col: 'presse_espace_ouvert' },
    // Pack Digital (15/12/2026) : la demande arrive ici comme les autres. Depuis le 20/12, ouvrir l'espace ici ne vaut pas accord :
    // accepter, règle Schär et lien de paiement restent dans Partenaires > Pack Digital (migration 20261220230000 appliquée)
    digital:    { titre: 'Annonceur · Pack Digital', groupe: 'partenaires', rub: 'partenaires', url: BASE + 'partenaire/', cls: 'dm-t-part' }
  };
  var FILTRES = [['tout', 'Tout'], ['exposants', 'Exposants'], ['partenaires', 'Partenaires'], ['club', 'Club'], ['presse', 'Presse']];
  var TYPES = [['benevole', 'Bénévole'], ['comite', 'Comité'], ['bureau', 'Bureau'], ['pro', 'Prestataire']];

  var S = { ouverte: false, items: [], param: {}, exposants: [], partenaires: [], filtre: 'tout', choix: {}, espaceChoisi: {}, occupe: {}, corrige: {}, trouvees: {}, lus: {}, traitees: null };   // lus : messages dépliés ; traitees : « Traitées » ouvert ou replié à la main
  function moi() { return (window.QG && QG.moi) || { admin: false, acces: [] }; }
  function peut(rub) { var m = moi(); return m.admin || (m.acces || []).some(function (a) { return a.rubrique === rub; }); }
  function ecrit(rub) { return window.QG ? QG.contexte(rub).ecriture : false; }
  function espaceOuvert(it) { var k = ESP[it.espace]; return !k.col || !!S.param[k.col]; }

  async function sur(p) { try { var r = await p; return r && !r.error ? (r.data || []) : []; } catch (e) { return []; } }
  async function lire() {
    var c = api.client, A = peut('exposants') || peut('partenaires') || peut('equipes') || peut('presse');
    var r = await Promise.all([
      c.from('parametres').select('*').maybeSingle(),
      A ? sur(c.from('demandes_acces').select('*').order('cree_le', { ascending: false }).limit(500)) : [],
      peut('equipes') ? sur(c.from('personnes').select('id,prenom,nom,type,statut,statut_le,cree_le,source').limit(5000)) : [],
      peut('equipes') ? sur(c.from('personnes_coordonnees').select('personne_id,email,message').limit(5000)) : [],
      peut('club') ? sur(c.from('club_membres').select('id,prenom,nom,pseudo,statut,statut_le,cree_le').limit(2000)) : [],
      peut('club') && ecrit('club') ? sur(c.rpc('club_coordonnees')) : [],
      peut('presse') ? sur(c.from('presse_demandes').select('id,prenom,nom,email,media,sujet,statut,statut_le,cree_le').order('cree_le', { ascending: false }).limit(1000)) : [],
      peut('exposants') ? sur(c.from('exposants').select('id,nom_affiche,raison_sociale,slug,responsable,emails_acces,email,espace,etape').order('nom_affiche').limit(2000)) : [],
      moi().admin ? sur(c.from('partenaires').select('id,nom,emails_acces').order('nom').limit(500)) : [],
      peut('partenaires') ? sur(c.from('partenaires_digital').select('*').order('cree_le', { ascending: false }).limit(500)) : [],
      moi().admin ? sur(c.from('mails_sortants').select('source,source_id,statut,cree_le,envoye_le').order('cree_le', { ascending: true }).limit(1000)) : [],
      // Demandes déjà prises en charge (29/12/2026, Morgan : « je veux pas voir des fiches de demande s'il y a pas de demande »)
      moi().admin ? sur(c.from('outils_docs').select('donnees').eq('outil', 'bp2027').eq('chemin', 'demandes-suivi').eq('doc_id', 'courant').maybeSingle()) : null
    ]);
    // Mail de refus (19/12/2026) : le dernier mail écrit pour chaque demande
    S.mails = {}; (r[10] || []).forEach(function (m) { S.mails[m.source + ':' + m.source_id] = m; });
    S.param = (r[0] && r[0].data) || {};
    var items = [], mois = Date.now() - 30 * 864e5, digitaux = {};
    (r[9] || []).forEach(function (d) { if (d.email) digitaux[String(d.email).toLowerCase()] = 1; });
    function recent(d) { return d && new Date(d).getTime() > mois; }
    r[1].forEach(function (d) {
      // Demandes exposant : réservées à l'administrateur complet (garde-fou de la base)
      if (d.espace === 'exposant' && !moi().admin) return;
      items.push({ cle: 'a' + d.id, src: 'acces', espace: d.espace, id: d.id, prenom: d.prenom, nomSeul: d.nom, nom: [d.prenom, d.nom].filter(Boolean).join(' ') || d.email, structure: d.structure, email: d.email,
        message: d.message, le: d.cree_le, etat: d.statut === 'nouvelle' ? 'a_traiter' : d.statut, traite_le: d.traite_le, manuel: d.origine === 'manuel', par: d.traite_par, cible: d.cible,
        tag: d.espace === 'partenaire' && d.email && digitaux[String(d.email).toLowerCase()] ? 'digital' : null });
      // Demande réexaminée : la fiche d'avant reste proposée (pas de fiche en double)
      if (d.statut === 'nouvelle' && d.cible && (d.espace === 'exposant' || d.espace === 'partenaire') && !('a' + d.id in S.choix)) S.choix['a' + d.id] = d.cible;
      // Équipe : rôle demandé dans le formulaire (« Rôle demandé : Membre du comité ») → profil présélectionné, à confirmer
      var rd = d.espace === 'equipe' && /R[ôo]le demand[ée] : Membre du (comit[ée]|bureau)/i.exec(d.message || '');
      if (d.statut === 'nouvelle' && rd && !('a' + d.id in S.choix)) S.choix['a' + d.id] = /bureau/i.test(rd[1]) ? 'bureau' : 'comite';
    });
    var coord = {}; r[3].forEach(function (x) { coord[x.personne_id] = x; });
    r[2].forEach(function (p) {
      if (p.source !== 'candidature') return;
      var a = p.statut === 'candidat' || p.statut === 'en_attente';
      if (!a && !(p.statut === 'accepte' || p.statut === 'refuse' || p.statut === 'retire')) return;
      if (!a && !recent(p.statut_le)) return;
      items.push({ cle: 'b' + p.id, src: 'benevole', espace: 'benevole', id: p.id, prenom: p.prenom, nom: [p.prenom, p.nom].filter(Boolean).join(' '), email: (coord[p.id] || {}).email,
        message: (coord[p.id] || {}).message, le: p.cree_le, etat: a ? 'a_traiter' : p.statut === 'accepte' ? 'validee' : p.statut === 'retire' ? 'retiree' : 'refusee', traite_le: p.statut_le });
    });
    var cc = {}; r[5].forEach(function (x) { cc[x.id] = x; });
    r[4].forEach(function (m) {
      var a = m.statut === 'candidat' || m.statut === 'en_attente';
      if (!a && !((m.statut === 'accepte' || m.statut === 'refuse' || m.statut === 'retire') && recent(m.statut_le))) return;
      items.push({ cle: 'c' + m.id, src: 'club', espace: 'club', id: m.id, prenom: m.prenom, nom: [m.prenom, m.nom].filter(Boolean).join(' '), structure: '@' + m.pseudo, email: (cc[m.id] || {}).email,
        le: m.cree_le, etat: a ? 'a_traiter' : m.statut === 'accepte' ? 'validee' : m.statut === 'retire' ? 'retiree' : 'refusee', traite_le: m.statut_le });
    });
    // Une demande d'accès presse validée crée sa ligne presse : on ne la montre qu'une fois
    var cibles = {}; items.forEach(function (it) { if (it.cible) cibles[it.cible] = 1; });
    r[6].forEach(function (d) {
      if (cibles[d.id]) return;
      var a = d.statut === 'nouvelle';
      if (!a && !((d.statut === 'acceptee' || d.statut === 'refusee' || d.statut === 'retiree') && recent(d.statut_le))) return;
      items.push({ cle: 'p' + d.id, src: 'presse', espace: 'presse', id: d.id, prenom: d.prenom, nom: d.prenom + ' ' + d.nom, structure: d.media, email: d.email, message: d.sujet,
        le: d.cree_le, etat: a ? 'a_traiter' : d.statut === 'acceptee' ? 'validee' : d.statut === 'retiree' ? 'retiree' : 'refusee', traite_le: d.statut_le });
    });
    (r[9] || []).forEach(function (d) {
      // Espace avant l'accord (20/12) : une demande nouvelle dont l'espace est ouvert est traitée ici (sa ligne d'accès suit dans
      // « Traitées ») ; la décision sur le pack reste dans Pack Digital
      var avant = Object.prototype.hasOwnProperty.call(d, 'espace_ouvert_le'), a = d.statut === 'nouvelle' && !(avant && d.espace_ouvert_le);
      if (!a && !((d.statut === 'acceptee' || d.statut === 'payee' || d.statut === 'refusee') && recent(d.statut_le))) return;
      items.push({ cle: 'd' + d.id, src: 'digital', espace: 'digital', id: d.id, prenom: d.prenom, nom: [d.prenom, d.nom].filter(Boolean).join(' ') || d.email, structure: d.marque, email: d.email,
        message: d.message, le: d.cree_le, etat: a ? 'a_traiter' : d.statut === 'refusee' ? 'refusee' : 'validee', traite_le: d.statut_le, avant: avant });
    });
    // L'équipe se décide dans Bénévoles (26/12/2026) : une seule liste, une seule décision. Ici, un renvoi avec le nombre.
    S.equipe = window.FLORE_EQUIPE && FLORE_EQUIPE.modele() ? FLORE_EQUIPE.candidatures().filter(function (c) { return c.statut === 'candidat'; }).length : items.filter(function (it) { return ESP[it.espace].groupe === 'equipe' && it.etat === 'a_traiter'; }).length;
    S.pourEquipe = items.filter(function (it) { return ESP[it.espace].groupe === 'equipe' && it.etat === 'a_traiter'; });   // l'accueil les compte toujours
    items = items.filter(function (it) { return ESP[it.espace].groupe !== 'equipe'; });
    items = items.filter(function (it) { return it.etat === 'a_traiter' || recent(it.traite_le); });
    items.sort(function (x, y) { return (x.le || '') < (y.le || '') ? 1 : -1; });
    S.items = items; S.exposants = r[7]; S.partenaires = r[8];
    // Exposant déjà connu (21/12/2026) : par son adresse, mais aussi par la raison sociale, le slug, l'identifiant de l'adresse
    // (avant @, s'il est distinctif) ou le responsable. Une seule fiche qui ressemble fortement : elle est présélectionnée
    // (« Fiche existante trouvée »), pour ne pas créer de fiche en double.
    S.trouvees = {};
    items.forEach(function (it) {
      if (it.src !== 'acces' || it.espace !== 'exposant' || it.etat !== 'a_traiter') return;
      var c = correspondances(it), fortes = c.filter(function (x) { return x.forte; });
      S.trouvees[it.cle] = c;
      if (fortes.length === 1 && !(it.cle in S.choix)) S.choix[it.cle] = fortes[0].e.id;
    });
    // Demande mal tapée classée après correction : « Adresse corrigée » au lieu de « Refusée », sans « Écrire un mail »
    items.forEach(function (it) {
      if (it.src !== 'acces' || it.etat !== 'refusee') return;
      var sg = suggestion(it.email);
      if (sg && items.some(function (x) { return x.src === 'acces' && x.espace === it.espace && x.etat === 'validee' && (x.email || '').toLowerCase() === sg.email; })) it.corrigee = sg.email;
    });
    // Prise en charge : hors de la liste et de la pastille jusqu'à la date prévue, puis la demande revient d'elle-même
    var suivi = (r[11] && r[11].donnees && r[11].donnees.suivi) || {}, ajd = new Date().toISOString().slice(0, 10);
    items.forEach(function (it) {
      var s = it.etat === 'a_traiter' && Object.prototype.hasOwnProperty.call(suivi, it.id) ? suivi[it.id] : null;
      if (s && s.jusqu_au >= ajd && !(S.repris || {})[it.cle]) { it.etat = 'en_cours'; it.suivi = s; }
    });
    majPastille();
  }
  // ------------------------------------------------------------ Fiche exposant existante
  function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim(); }
  function serre(s) { return norm(s).replace(/ /g, ''); }
  function nomFiche(e) { return e.nom_affiche || e.raison_sociale || e.slug || 'Fiche sans nom'; }
  // Adresse absente de la fiche choisie (26/12/2026) : le formulaire est public, n'importe qui peut écrire le nom d'une marque.
  // Vrai seulement si la fiche a déjà une adresse et que celle de la demande n'y est pas : la personne qui valide est prévenue.
  function adresseInconnue(e, email) {
    var L = e ? [e.email].concat(e.emails_acces || []).filter(Boolean).map(function (x) { return String(x).trim().toLowerCase(); }) : [];
    return L.length > 0 && L.indexOf(String(email || '').trim().toLowerCase()) < 0;
  }
  // Identifiants d'adresse qui ne disent rien de la personne (contact@, info@, hello@…) : jamais comparés
  var GENERIQUES = /^(contact|contacts|info|infos|information|hello|bonjour|salut|commande|commandes|admin|accueil|boutique|shop|store|vente|ventes|sales|service|services|support|team|equipe|direction|secretariat|compta|comptabilite|facturation|factures|noreply|mail|email|office|bureau|gerant|gerance|pro|perso|reservation|reservations|marketing|communication|presse|rh|jobs|recrutement|newsletter|atelier|magasin|clients?|serviceclient)$/;
  function decoupe(email) {
    var e = String(email || '').trim().toLowerCase(), i = e.lastIndexOf('@');
    if (i < 1) return null;
    var id = e.slice(0, i), dom = e.slice(i + 1), sg = suggestion(e);
    return { id: id, idSerre: serre(id), dom: sg ? sg.domaine : dom, distinctif: !GENERIQUES.test(serre(id)) && serre(id).length >= 4 };
  }
  function proche(a, b) { if (!a || !b) return false; if (a === b) return true; var c = a.length < b.length ? a : b, l = a.length < b.length ? b : a; return c.length >= 5 && l.indexOf(c) >= 0; }
  function correspondances(it) {
    var st = serre(it.structure), pre = st.slice(0, 6), ad = decoupe(it.email), qui = norm([it.prenom, it.nomSeul].filter(Boolean).join(' ')).split(' ').filter(function (x) { return x.length > 1; });
    var res = [];
    S.exposants.forEach(function (e) {
      var r = [], faible = false;
      var mails = [e.email].concat(e.emails_acces || []).filter(Boolean).map(function (x) { return String(x).toLowerCase(); });
      if (it.email && mails.indexOf(String(it.email).toLowerCase()) >= 0) r.push('même adresse');
      else if (ad) {
        var parts = mails.map(decoupe).filter(Boolean);
        if (ad.distinctif && parts.some(function (p) { return p.idSerre === ad.idSerre; })) r.push('même début d\'adresse (' + ad.id + '@)');
        else if (!FLORE_ADRESSE.grandPublic(ad.dom) && parts.some(function (p) { return p.dom === ad.dom; })) r.push('même domaine (@' + ad.dom + ')');
      }
      var noms = [['nom', serre(e.nom_affiche)], ['raison sociale', serre(e.raison_sociale)], ['slug', String(e.slug || '').replace(/-/g, '')]];
      var nm = st ? noms.filter(function (n) { return proche(st, n[1]); })[0] : null;
      if (nm) r.push('même ' + nm[0]);
      else if (pre.length >= 4 && noms.some(function (n) { return n[1] && n[1].indexOf(pre) >= 0; })) faible = true;
      // Identifiant de l'adresse proche du nom de la fiche (« delicesdemarie@… » et la fiche « Les Délices de Marie »)
      if (!nm && ad && ad.distinctif && ad.idSerre.length >= 6 && noms.some(function (n) { return n[1].length >= 6 && proche(ad.idSerre.replace(/[0-9]+$/, ''), n[1]); })) r.push('adresse proche du nom');
      if (qui.length >= 2) {
        var resp = norm(e.responsable).split(' ');
        if (qui.every(function (x) { return resp.indexOf(x) >= 0; })) r.push('même responsable');
      }
      if (r.length || faible) res.push({ e: e, raisons: r, forte: r.length > 0 });
    });
    return res.sort(function (a, b) { return b.raisons.length - a.raisons.length || nomFiche(a.e).localeCompare(nomFiche(b.e), 'fr'); });
  }
  function aTraiter() { return S.items.filter(function (i) { return i.etat === 'a_traiter'; }); }
  function majPastille() { if (window.QG && QG.pastille) { var n = aTraiter().length; QG.pastille('demandes', n, n + ' demande' + (n > 1 ? 's' : '') + ' d\'accès à traiter'); } }

  // ------------------------------------------------------------ Affichage
  // Liaisons (24/12/2026) : de la demande à l'endroit où la personne vit dans le Dashboard, avec ce qui est déjà lu ici.
  // Exposant : sa fiche (celle de la demande, sinon celle qui porte son adresse) ; les autres : l'écran de leur rubrique.
  function lienFiche(id) { return '#/exposants/structure/' + id; }
  function suiteDe(it) {
    if (it.espace === 'exposant') {
      var m = String(it.email || '').toLowerCase();
      var f = S.exposants.find(function (e) { return it.cible && e.id === it.cible; }) || (m && S.exposants.find(function (e) { return (e.emails_acces || []).some(function (x) { return String(x).toLowerCase() === m; }); }));
      return f ? { lien: lienFiche(f.id), t: 'Ouvrir sa fiche', aide: 'Fiche exposant : ' + nomFiche(f) } : null;
    }
    if (it.etat !== 'validee') return null;
    if (it.espace === 'equipe' || it.espace === 'benevole') return peut('equipes') ? { lien: '#/organigramme', t: 'Voir l\'équipe', aide: 'Organigramme : lui donner une équipe et ses créneaux' } : null;
    if (it.espace === 'presse') return peut('presse') ? { lien: '#/presse', t: 'Voir la presse', aide: 'Relations presse' } : null;
    if (it.espace === 'club') return peut('club') ? { lien: '#/club', t: 'Voir le Club', aide: 'Club Influence' } : null;
    return null;
  }
  // Accès ouvert : le message propose la suite (sa fiche, l'équipe, la presse), cherchée au moment du clic, une fois l'écran relu
  function dire(m, it, email, cible) {
    var suite = function () { return suiteDe(Object.assign({}, it, { etat: 'validee', email: email, cible: cible || it.cible })) || (it.espace === 'exposant' ? { lien: '#/exposants/suivi' } : it.espace === 'partenaire' ? { lien: '#/partenaires/fiches' } : null); };
    var t = { exposant: 'Ouvrir sa fiche', partenaire: 'Voir les partenaires', equipe: 'Voir l\'équipe', benevole: 'Voir l\'équipe', presse: 'Voir la presse', club: 'Voir le Club' }[it.espace];
    if (!UI || !UI.toast || !window.FLORE_ROUTE || !t || !suite()) return toast(m, 'ok');
    UI.toast(m, { type: 'ok', duree: 9000, libelleAnnuler: t, annuler: function () { var s = suite(); if (s) window.FLORE_ROUTE.aller(s.lien); } });
  }
  // Liste déroulante : le choix s'affiche en entier, sur deux lignes s'il le faut (le menu du navigateur coupait les noms longs sous sa flèche)
  function liste(attr, options, texte) { return '<span class="dm-sel"><span class="dm-sel-t" aria-hidden="true">' + esc(texte) + '</span><select ' + attr + '>' + options + '</select></span>'; }
  function texteChoisi(s) { var o = s.selectedOptions[0]; return o ? o.getAttribute('data-t') || o.text : ''; }
  function acces(e, max) { var n = (e.emails_acces || []).length; return n ? ' · ' + n + ' accès sur ' + max : ''; }
  function phrase(L) { var t = L.join(', '); return t.charAt(0).toUpperCase() + t.slice(1); }
  function choixHtml(it) {
    var v = S.choix[it.cle];
    if (it.espace === 'exposant') {
      var cor = S.trouvees[it.cle] || [], fortes = cor.filter(function (x) { return x.forte; });
      var proches = cor.map(function (x) { return x.e; });
      var fiche = v ? S.exposants.find(function (e) { return e.id === v; }) : null, ec = S.espaceChoisi[it.cle] || (fiche && fiche.espace) || '';
      if (fiche && proches.indexOf(fiche) < 0) proches.unshift(fiche);
      var selEsp = '<div class="dm-choix"><span id="dm-esp-' + it.cle + '">Espace</span><div class="dm-deux" role="radiogroup" aria-labelledby="dm-esp-' + it.cle + '">' +
        [['jardin', 'Jardin des Saveurs'], ['boutique', 'Boutique']].map(function (o) { return '<button type="button" role="radio" aria-checked="' + (ec === o[0]) + '" data-dm-esp="' + o[0] + '" data-cle="' + it.cle + '">' + o[1] + '</button>'; }).join('') + '</div></div>';
      // Fiche existante trouvée (21/12/2026) : on dit pourquoi, et comment créer quand même une nouvelle fiche
      var choisie = v ? cor.filter(function (x) { return x.forte && x.e.id === v; })[0] : null, note = '';
      if (fiche && adresseInconnue(fiche, S.corrige[it.cle] || it.email)) note = '<p class="dm-trouvee dm-trouvee-plus" role="note"><b>Adresse inconnue de la fiche ' + esc(nomFiche(fiche)) + '</b><span>' + (choisie ? esc(phrase(choisie.raisons)) + ', mais cette adresse n\'y est pas. ' : '') + 'Si vous validez, cette personne lira et modifiera tout le dossier : vérifiez d\'abord auprès du contact déjà connu. Autre structure : « Nouvelle fiche ». <a href="' + lienFiche(fiche.id) + '">Ouvrir sa fiche</a></span></p>';
      else if (choisie) note = '<p class="dm-trouvee" role="note"><b>Fiche existante trouvée : ' + esc(nomFiche(choisie.e)) + '</b><span>' + esc(phrase(choisie.raisons)) + '. Choisissez « Nouvelle fiche » seulement si c\'est une autre structure. <a href="' + lienFiche(choisie.e.id) + '">Ouvrir sa fiche</a></span></p>';
      else if (!v && fortes.length > 1) note = '<p class="dm-trouvee dm-trouvee-plus" role="note"><b>' + fortes.length + ' fiches existantes ressemblent à cette demande</b><span>Choisissez la bonne dans « Fiche proposée » pour éviter une fiche en double.</span></p>';
      else if (!v && fortes.length === 1) note = '<p class="dm-trouvee dm-trouvee-plus" role="note"><b>Fiche existante possible : ' + esc(nomFiche(fortes[0].e)) + '</b><span>' + esc(phrase(fortes[0].raisons)) + '. Vous avez choisi une nouvelle fiche. <a href="' + lienFiche(fortes[0].e.id) + '">Ouvrir la fiche existante</a></span></p>';
      var opt = '<option value="" data-t="Nouvelle fiche">Nouvelle fiche : ' + esc(it.structure || it.nom) + '</option>' +
        (proches.length ? '<optgroup label="Fiche proposée">' + proches.map(function (e) { var x = cor.filter(function (y) { return y.e === e; })[0];
          return '<option value="' + e.id + '" data-t="' + esc(nomFiche(e)) + '"' + (v === e.id ? ' selected' : '') + '>' + esc(nomFiche(e)) + (x && x.forte ? ' · ' + esc(x.raisons[0].replace(/ \(.*\)$/, '')) : '') + '</option>'; }).join('') + '</optgroup>' : '') +
        '<optgroup label="Ajouter à une fiche existante">' + S.exposants.map(function (e) { return '<option value="' + e.id + '" data-t="' + esc(nomFiche(e)) + '"' + (v === e.id && proches.indexOf(e) < 0 ? ' selected' : '') + '>' + esc(nomFiche(e)) + acces(e, 3) + '</option>'; }).join('') + '</optgroup>';
      return '<label class="dm-choix"><span>Structure</span>' + liste('data-dm-choix="' + it.cle + '"', opt, fiche ? nomFiche(fiche) : 'Nouvelle fiche') + '</label>' + note + selEsp;
    }
    if (it.espace === 'partenaire') {
      var part = S.partenaires.find(function (p) { return p.id === v; });
      return '<label class="dm-choix"><span>Partenaire</span>' + liste('data-dm-choix="' + it.cle + '"', '<option value="">Choisir le partenaire…</option>' +
        S.partenaires.map(function (p) { return '<option value="' + p.id + '"' + (v === p.id ? ' selected' : '') + '>' + esc(p.nom) + '</option>'; }).join(''), part ? part.nom : 'Choisir le partenaire…') + '</label>';
    }
    if (it.espace === 'equipe') {
      var ty = TYPES.filter(function (t) { return t[0] === (v || 'benevole'); })[0] || TYPES[0];
      return '<label class="dm-choix"><span>Profil</span>' + liste('data-dm-choix="' + it.cle + '"', TYPES.map(function (t) { return '<option value="' + t[0] + '"' + (ty === t ? ' selected' : '') + '>' + t[1] + '</option>'; }).join(''), ty[1]) + '</label>';
    }
    return '';
  }
  // Adresse de la carte, avec l'avertissement si le domaine est certainement mal tapé (21/12/2026)
  function peutCorriger(it) { return it.src === 'acces' && espacesDonnables().some(function (d) { return d[0] === it.espace; }); }
  function mailCarte(it, peutEcrire) {
    if (!it.email) return '<p class="dm-mail"><em>Adresse visible avec l\'écriture</em></p>';
    var sg = suggestion(it.email), corr = S.corrige[it.cle];
    if (corr) return '<p class="dm-mail"><s>' + esc(it.email) + '</s> <b>' + esc(corr) + '</b></p>' +
      '<div class="dm-alerte dm-alerte-ok" role="note"><p><b>Adresse corrigée.</b> Le code partira à ' + esc(corr) + '. La demande tapée avec ' + esc(it.email) + ' sera classée, sans aucun e-mail.</p>' +
      '<button type="button" class="dm-btn dm-petit" data-dm="decorriger" data-cle="' + it.cle + '">Annuler la correction</button></div>';
    if (!sg) return it.nom === it.email ? '' : '<p class="dm-mail">' + esc(it.email) + '</p>';
    var bouton = it.etat === 'a_traiter' && peutEcrire && peutCorriger(it) && !moi().apercu;
    return '<p class="dm-mail">' + esc(it.email) + '</p>' +
      '<div class="dm-alerte" role="alert"><p><b>Adresse sans doute mal tapée.</b> «&nbsp;' + esc(sg.tape) + '&nbsp;» est une faute de frappe courante : le code risque de ne jamais arriver. Adresse probable&nbsp;: <b>' + esc(sg.email) + '</b>.' +
      (bouton ? '' : ' Vérifiez l\'adresse avec la personne avant de valider.') + '</p>' +
      (bouton ? '<button type="button" class="dm-btn dm-petit dm-marine" data-dm="corriger" data-cle="' + it.cle + '" aria-label="Corriger en ' + esc(sg.email) + '">Corriger l\'adresse</button>' : '') + '</div>';
  }
  function carte(it) {
    var k = ESP[it.espace], peutEcrire = ecrit(k.rub) && (it.espace !== 'partenaire' || moi().admin), ouvert = espaceOuvert(it), occ = S.occupe[it.cle];
    return '<article class="dm-carte" data-cle="' + it.cle + '">' +
      '<header><span class="dm-tag ' + k.cls + '">' + k.titre + '</span><time>' + quand(it.le) + '</time></header>' +
      '<h3>' + esc(it.nom) + '</h3>' + (it.structure ? '<p class="dm-struct">' + esc(it.structure) + '</p>' : '') +
      mailCarte(it, peutEcrire) +
      (it.message ? '<blockquote>' + (it.message.length > 220 ? '<p>' + esc(S.lus[it.cle] ? it.message : it.message.slice(0, 200).replace(/\s+\S*$/, '') + '…') + '</p><button type="button" class="dm-lire" data-dm="lire" data-cle="' + it.cle + '" aria-expanded="' + !!S.lus[it.cle] + '">' + (S.lus[it.cle] ? 'Replier' : 'Lire la suite') + '</button>' : esc(it.message)) + '</blockquote>' : '') +
      (it.src === 'digital' && it.avant ? '<p class="dm-info">Ouvrir l\'espace n\'accepte pas le pack : la marque crée sa fiche et sa facturation. Accepter, règle Schär et lien de paiement restent dans Pack Digital.</p>' +
        (moi().admin && !moi().apercu
          ? '<div class="dm-actions dm-actions-col"><button class="dm-btn dm-oui" data-dm="valider" data-cle="' + it.cle + '"' + (occ ? ' disabled' : '') + '>Ouvrir l\'espace et envoyer le code</button>' +
            '<a class="dm-btn" href="/partenaires/fiches/pack-digital">Décider dans Pack Digital</a></div>'
          : '<p class="dm-ferme">Seul l\'administrateur ouvre un espace partenaire.</p><div class="dm-actions"><a class="dm-btn dm-oui" href="/partenaires/fiches/pack-digital">Voir dans Pack Digital</a></div>')
      : it.src === 'digital' ? '<p class="dm-ferme">Accepter, règle Schär et lien de paiement se font dans Partenaires &gt; Pack Digital. L\'espace s\'ouvre à l\'acceptation.</p>' +
        '<div class="dm-actions"><a class="dm-btn dm-oui" href="/partenaires/fiches/pack-digital">Traiter dans Pack Digital</a></div>'
      : peutEcrire ? choixHtml(it) +
        (ouvert ? '' : '<p class="dm-ferme">Espace ' + k.titre.toLowerCase() + ' fermé : le code partira quand vous l\'ouvrirez.</p>') +
        '<div class="dm-actions"><button class="dm-btn dm-oui" data-dm="valider" data-cle="' + it.cle + '"' + (occ ? ' disabled' : '') + '>' + (ouvert ? 'Valider et envoyer le code' : 'Valider') + '</button>' +
        '<button class="dm-btn dm-non" data-dm="refuser" data-cle="' + it.cle + '"' + (occ ? ' disabled' : '') + '>Refuser</button></div>'
        : '<p class="dm-ferme">Lecture seule.</p>') +
      '</article>';
  }
  function rendre() {
    var v = $('#dm-vue'); if (!v || !S.ouverte) return;
    var aT = aTraiter(), enCours = S.items.filter(function (i) { return i.etat === 'en_cours'; }), fait = S.items.filter(function (i) { return i.etat !== 'a_traiter' && i.etat !== 'en_cours'; });
    function f(i) { return S.filtre === 'tout' || ESP[i.espace].groupe === S.filtre; }
    var nb = {}; aT.forEach(function (i) { var g = ESP[i.espace].groupe; nb[g] = (nb[g] || 0) + 1; });
    // En-tête compact (20/12, Morgan : « les fenêtres ça prend trop de place ») : deux pastilles Actif / Désactivé, onglets juste dessous
    var ouvertes = !!S.param.demandes_acces_ouvertes, expoOuv = !!S.param.ouverture_exposants, regle = moi().admin && !moi().apercu;
    function pin(cle, nom, court, on, aide) {
      var corps = '<span class="dm-pin-n"><span class="dm-pin-l">' + nom + '</span><span class="dm-pin-c">' + court + '</span></span><span class="dm-pin-e"><i aria-hidden="true"></i>' + (on ? 'Actif' : 'Désactivé') + '</span>';
      return regle ? '<button type="button" class="dm-pin' + (on ? ' dm-pin-on' : '') + '" data-dm="' + cle + '" aria-pressed="' + on + '" title="' + esc(aide) + '">' + corps + '</button>'
        : '<span class="dm-pin' + (on ? ' dm-pin-on' : '') + '" title="' + esc(aide) + '">' + corps + '</span>';
    }
    var h = '<section class="dm-tete"><div class="dm-tete-t"><h1>Demandes d\'accès</h1><p><b>' + aT.length + '</b> à traiter · <b>' +
      fait.filter(function (i) { return i.etat === 'validee'; }).length + '</b> validées en 30 j</p></div>' +
      '<div class="dm-tete-d"><div class="dm-pins">' +
      pin('inter', 'Demander l\'accès', 'Demandes', ouvertes, ouvertes ? 'Les pages de connexion acceptent les demandes. Rien ne part sans votre clic.' : 'Les pages de connexion affichent seulement « Écrivez-nous à contact@ ».') +
      pin('expo', 'Espaces exposants', 'Exposants', expoOuv, expoOuv ? 'Une demande d\'exposant validée ouvre son espace et lui envoie son code.' : 'En attente : aucun nouvel espace exposant ne s\'ouvre (ceux déjà ouverts le restent).') +
      '</div>' + (espacesDonnables().length ? '<button class="dm-btn dm-donner" data-dm="donner">+ Donner un accès</button>' : '') + '</div></section>';
    h += '<nav class="dm-filtres">' + FILTRES.map(function (x) { var n = x[0] === 'tout' ? aT.length : (nb[x[0]] || 0);
      return '<button data-dm-filtre="' + x[0] + '" aria-selected="' + (S.filtre === x[0]) + '">' + x[1] + (n ? ' <span>' + n + '</span>' : '') + '</button>'; }).join('') + (S.equipe ? '<a class="dm-btn dm-petit" href="/benevoles">' + S.equipe + (S.equipe > 1 ? ' candidatures' : ' candidature') + ' dans Bénévoles</a>' : '') + '</nav>';
    var liste = aT.filter(f);
    h += liste.length ? '<div class="dm-liste">' + liste.map(carte).join('') + '</div>' : '<div class="dm-vide"><b>Rien à traiter.</b><span>Les nouvelles demandes arrivent ici, avec une pastille dans le menu.</span></div>';
    var suivies = enCours.filter(f);
    if (suivies.length) h += '<details class="dm-traitees dm-suivies"' + (S.suiviOuvert ? ' open' : '') + '><summary><h2 class="dm-h2">Claude s\'en occupe <span>' + suivies.length + '</span></h2></summary><div class="dm-table">' + suivies.map(function (i) {
      return '<div class="dm-ligne dm-suivie"><b>' + esc(i.nom) + (i.structure ? '<small>' + esc(i.structure) + '</small>' : '') + '</b><span class="dm-suivie-n">' + esc(i.suivi.note) + '</span>' +
        '<button type="button" class="dm-btn dm-petit" data-dm="reprendre" data-cle="' + i.cle + '">Décider moi-même</button></div>';
    }).join('') + '</div></details>';
    var faits = fait.filter(f);
    if (faits.length) {
      var ouvertes30 = S.traitees === null ? !(window.matchMedia && window.matchMedia('(max-width: 760px)').matches) || !liste.length : S.traitees;
      h += '<details class="dm-traitees"' + (ouvertes30 ? ' open' : '') + '><summary><h2 class="dm-h2">Traitées ces 30 derniers jours <span>' + faits.length + '</span></h2></summary><div class="dm-table">' + faits.map(function (i) {
        var k = ESP[i.espace], kt = ESP[i.tag || i.espace], w = ecrit(k.rub) && !moi().apercu, occ = S.occupe[i.cle] ? ' disabled' : '', bt = '', su = suiteDe(i);
        if (su) bt += '<a class="dm-btn dm-petit" href="' + su.lien + '" title="' + esc(su.aide) + '">' + su.t + '</a>';
        if (i.src === 'digital') bt = '<a class="dm-btn dm-petit" href="/partenaires/fiches/pack-digital">Voir dans Pack Digital</a>';
        else if (w && i.etat === 'validee') {
          if (i.email) bt += '<button class="dm-btn dm-petit" data-dm="code" data-cle="' + i.cle + '"' + (espaceOuvert(i) ? '' : ' disabled title="Espace fermé"') + '>Renvoyer le code</button>';
          if (i.espace !== 'partenaire' || moi().admin) bt += '<button class="dm-btn dm-petit dm-non" data-dm="retirer" data-cle="' + i.cle + '"' + occ + '>Retirer l\'accès</button>';
        } else if (w && (i.etat === 'refusee' || i.etat === 'retiree')) {
          var ml = i.etat === 'refusee' ? mailDe(i) : null;
          if (i.etat === 'refusee' && !i.corrigee && peutMail(i) && (!ml || ml.statut === 'echec' || ml.statut === 'annule')) bt += '<button class="dm-btn dm-petit" data-dm="mail" data-cle="' + i.cle + '"' + occ + '>' + (ml ? 'Réécrire le mail' : 'Écrire un mail') + '</button>';
          bt += '<button class="dm-btn dm-petit" data-dm="reexaminer" data-cle="' + i.cle + '"' + occ + '>Réexaminer</button>';
        }
        return '<div class="dm-ligne"><span class="dm-tag ' + kt.cls + '">' + kt.titre + '</span><b>' + esc(i.nom) + (i.structure ? '<small>' + esc(i.structure) + '</small>' : '') + '</b><span class="dm-mail">' + esc(i.email || '') + '</span>' +
          '<span class="dm-etat dm-' + (i.corrigee ? 'corrigee' : i.etat) + '"' + (i.corrigee ? ' title="Accès donné à ' + esc(i.corrigee) + '"' : '') + '>' + (i.etat === 'retiree' ? 'Accès retiré' : i.corrigee ? 'Adresse corrigée' : i.manuel ? 'Ajouté' + (i.par ? ' par ' + esc(String(i.par).split('@')[0]) : '') : i.etat === 'validee' ? 'Validée' : 'Refusée') + ' · ' + quand(i.traite_le) + (i.etat === 'refusee' ? etatMail(mailDe(i)) : '') + '</span>' +
          '<span class="dm-l-act">' + bt + '</span></div>';
      }).join('') + '</div></details>';
    }
    v.innerHTML = h;
  }

  // ------------------------------------------------------------ Actions
  function trouver(cle) { return S.items.find(function (i) { return i.cle === cle; }); }
  async function rpc(nom, p) { var r = await api.client.rpc(nom, p); if (r.error) throw r.error; return r.data; }
  async function validerDigital(it, ancre) {
    if (!(await UI.confirmer(ancre, { texte: 'Ouvrir l\'espace de ' + (it.structure || it.nom) + ' ?', consequence: 'Son code de connexion part maintenant à ' + it.email +
        '. La marque crée sa fiche et sa facturation. Ce n\'est pas un accord : le Pack Digital reste à décider dans Partenaires > Pack Digital, aucun lien de paiement avant.' + gareAdresse(it.email), ok: suggestion(it.email) ? 'Envoyer quand même' : 'Ouvrir et envoyer le code' }))) return;
    S.occupe[it.cle] = true; rendre();
    try {
      await rpc('partenaire_digital_agir', { p_id: it.id, p_action: 'espace', p_lien: null });
      try { await window.FLORE_CODE.envoyer(it.email); toast('Espace ouvert, code envoyé à ' + it.email + '. Le pack reste à décider dans Pack Digital.', 'ok'); }
      catch (e) { toast('Espace ouvert, mais le code n\'est pas parti : ' + erreurTexte(e), 'erreur'); }
    } catch (e) { toast(erreurTexte(e), 'erreur'); }
    delete S.occupe[it.cle];
    await recharger();
  }
  async function valider(it, ancre) {
    if (it.src === 'digital') return it.avant && moi().admin ? validerDigital(it, ancre) : null;
    var k = ESP[it.espace], ch = S.choix[it.cle] || null;
    if (it.espace === 'partenaire' && !ch) { toast('Choisissez d\'abord le partenaire.', 'erreur'); return; }
    var fiche = ch ? S.exposants.find(function (e) { return e.id === ch; }) : null, esp = S.espaceChoisi[it.cle] || (fiche && fiche.espace) || null;
    if (it.espace === 'exposant' && !esp) { toast('Choisissez d\'abord l\'espace : Jardin des Saveurs ou Boutique.', 'erreur'); return; }
    var paramLisible = Object.keys(S.param || {}).length > 0;
    // Adresse corrigée (21/12/2026) : l'accès est donné à l'adresse corrigée (espace_acces_donner, même circuit), puis la demande
    // mal tapée est classée (espace_acces_refuser, sans aucun e-mail). La base ne permet pas de modifier l'adresse d'une demande.
    var corr = it.src === 'acces' ? S.corrige[it.cle] || null : null, adr = corr || it.email, sg = corr ? null : suggestion(it.email);
    var envoyer = (espaceOuvert(it) || (!paramLisible && it.src === 'acces')) && !!adr;
    // Équipe (20/12) : ouvrir l'accès ne vaut pas acceptation, la personne reste candidate jusqu'à l'Organigramme
    var eqAcces = it.src === 'acces' && it.espace === 'equipe';
    var gare = sg ? gareAdresse(it.email) + (peutCorriger(it) ? ' « Corriger » sur la carte change l\'adresse.' : '') : '';
    // Ce qui s'ouvre vraiment (26/12/2026) : la fiche choisie si l'adresse n'y est pas, ou tous les dossiers exposants pour le comité
    var cibleFiche = fiche || (it.espace === 'partenaire' && ch ? S.partenaires.find(function (p) { return p.id === ch; }) : null), inconnue = !!cibleFiche && adresseInconnue(cibleFiche, adr);
    var comite = eqAcces && ch === 'comite' && moi().admin;
    var attention = inconnue ? ' Attention : ' + adr + ' n\'est pas une adresse connue de la fiche « ' + (cibleFiche.nom || nomFiche(cibleFiche)) + ' ». Cette personne pourra lire et modifier tout son dossier. Vérifiez d\'abord auprès du contact déjà connu.'
      : comite ? ' Attention, comité : cette personne pourra aussi lire et modifier TOUS les dossiers exposants dans le Dashboard, dès maintenant.' : '';
    if ((envoyer || corr || attention) && !(await UI.confirmer(ancre, { danger: !!attention, texte: 'Ouvrir l\'accès de ' + it.nom + (corr ? ' avec l\'adresse corrigée' : '') + ' ?',
        consequence: (envoyer ? 'Son code de connexion part maintenant à ' + adr + '.' : 'L\'accès sera prêt pour ' + adr + ' ; le code partira quand l\'espace sera ouvert.') +
        (corr ? ' La demande tapée avec ' + it.email + ' est classée, sans aucun e-mail.' : '') + gare +
        (eqAcces ? (comite ? '' : ' Son espace s\'ouvre sur sa fiche seulement.') + ' La personne reste candidate tant que vous ne l\'acceptez pas dans l\'Organigramme.' : '') + attention,
        ok: attention ? 'J\'ai vérifié, ouvrir' : !envoyer ? 'Ouvrir l\'accès' : sg ? 'Envoyer quand même' : 'Ouvrir et envoyer' }))) return;
    S.occupe[it.cle] = true; rendre();
    try {
      if (it.src === 'acces') {
        var r;
        if (corr) {
          r = await rpc('espace_acces_donner', { p_espace: it.espace, p_email: corr, p_prenom: it.prenom || null, p_nom: it.nomSeul || null, p_structure: it.structure || null,
            p_cible: it.espace === 'equipe' ? null : ch, p_type: it.espace === 'equipe' ? (ch || 'benevole') : null });
          delete S.corrige[it.cle];
          try { await rpc('espace_acces_refuser', { p_demande: it.id }); }
          catch (e) { toast('Accès ouvert pour ' + corr + ', mais la demande tapée avec ' + it.email + ' reste à classer (Refuser, sans mail) : ' + erreurTexte(e), 'erreur'); }
        } else r = await rpc('espace_acces_valider', { p_demande: it.id, p_cible: it.espace === 'equipe' ? null : ch, p_type: it.espace === 'equipe' ? (ch || 'benevole') : null });
        if (r && r.espace_ouvert === false) envoyer = false;
        // Comité (décision du 15/12) : un seul onglet du Dashboard, Exposants en écriture, pour vérifier les dossiers.
        // Ni chiffres, ni partenaires, ni organigramme. Seul l'admin complet le donne.
        if (it.espace === 'equipe' && (ch || 'benevole') === 'comite' && adr && moi().admin) {
          var em = adr.toLowerCase(), ex = await api.client.from('membres').select('email').eq('email', em).maybeSingle();
          if (!ex.error && !ex.data) await api.client.from('membres').insert({ email: em, nom: it.nom || em, fonction: 'Comité' });
          var ac = await api.client.from('acces').upsert({ email: em, rubrique: 'exposants', cible: null, niveau: 'ecriture' }, { onConflict: 'email,rubrique,cible' });
          if (ac.error) toast('Accès équipe ouvert, mais l\'onglet Exposants du Dashboard n\'a pas été donné : ' + erreurTexte(ac.error), 'erreur');
          else toast('Comité : onglet Exposants du Dashboard donné à ' + em + ' (admin.flore-festival.fr).', 'ok');
        }
        // Exposant : son espace est fixé, et la fiche sort de « prospect » pour que le comité voie le dossier
        if (it.espace === 'exposant' && r && r.cible) {
          var f2 = S.exposants.find(function (e) { return e.id === r.cible; }), maj = { espace: esp };
          if (!f2 || !f2.etape || f2.etape === 'prospect') maj.etape = 'appele';
          var u = await api.client.from('exposants').update(maj).eq('id', r.cible);
          if (u.error) toast('Accès ouvert, mais l\'espace n\'a pas été enregistré : ' + erreurTexte(u.error), 'erreur');
        }
      } else if (it.src === 'benevole') await rpc('benevole_decider', { p_personne: it.id, p_statut: 'accepte' });
      else if (it.src === 'club') await rpc('club_decider', { p_id: it.id, p_statut: 'accepte' });
      else await rpc('presse_demande_decider', { p_id: it.id, p_statut: 'acceptee' });
      // Comité : la base le met « en attente » tant que sa majorité n'est pas confirmée
      if (it.src === 'acces' && it.espace === 'equipe' && (ch || 'benevole') === 'comite') {
        toast('Comité : cochez sa majorité puis Accepter dans l\'Organigramme pour finir.', 'ok');
        if (envoyer) { try { await window.FLORE_CODE.envoyer(adr); } catch (e) { toast('Le code n\'est pas parti : ' + erreurTexte(e), 'erreur'); } }
      } else if (envoyer) {
        try { await window.FLORE_CODE.envoyer(adr); dire(eqAcces ? 'Accès ouvert, code envoyé à ' + adr + '. Candidature à accepter dans l\'Organigramme.' : 'Accès ouvert. Code envoyé à ' + adr, it, adr, r && r.cible); }
        catch (e) { toast('Accès ouvert, mais le code n\'est pas parti : ' + erreurTexte(e), 'erreur'); }
      } else toast('Accès prêt. Espace ' + k.titre.toLowerCase() + ' fermé : aucun code envoyé.', 'ok');
    } catch (e) { toast(erreurTexte(e), 'erreur'); }
    delete S.occupe[it.cle];
    await recharger();
  }
  // ------------------------------------------------------------ Donner un accès à la main (même circuit, base : espace_acces_donner)
  var DONNER = [['exposant', 'Exposant'], ['partenaire', 'Partenaire'], ['equipe', 'Équipe'], ['presse', 'Presse']];
  function espacesDonnables() {
    return DONNER.filter(function (d) { return ecrit(ESP[d[0]].rub) && ((d[0] !== 'partenaire' && d[0] !== 'exposant') || moi().admin) && !moi().apercu; });
  }
  function champsDonner(esp) {
    var struct = esp === 'presse' ? 'Média' : esp === 'exposant' ? 'Structure (nouvelle fiche)' : '';
    var h = '<div class="dm-f-ligne"><label>Prénom<input name="prenom" maxlength="80" autocomplete="off"></label><label>Nom<input name="nom" maxlength="80" autocomplete="off"></label></div>' +
      '<label>E-mail<input name="email" type="email" maxlength="200" required autocomplete="off" placeholder="prenom@structure.fr"></label>' +
      '<div class="dm-alerte" data-dm-sugg role="alert" hidden></div>';
    if (esp === 'exposant') h += '<label>Fiche exposant' + liste('name="cible"', '<option value="">Nouvelle fiche</option>' + S.exposants.map(function (e) { return '<option value="' + e.id + '" data-t="' + esc(nomFiche(e)) + '">' + esc(nomFiche(e)) + acces(e, 3) + '</option>'; }).join(''), 'Nouvelle fiche') + '</label>';
    if (esp === 'partenaire') h += '<label>Partenaire' + liste('name="cible" required', '<option value="">Choisir…</option>' + S.partenaires.map(function (p) { return '<option value="' + p.id + '" data-t="' + esc(p.nom) + '">' + esc(p.nom) + acces(p, 5) + '</option>'; }).join(''), 'Choisir…') + '</label>';
    if (esp === 'equipe') h += '<label>Profil' + liste('name="type"', TYPES.map(function (t) { return '<option value="' + t[0] + '">' + t[1] + '</option>'; }).join(''), TYPES[0][1]) + '</label>';
    if (struct) h += '<label>' + struct + '<input name="structure" maxlength="160" autocomplete="off"' + (esp === 'presse' ? ' required' : '') + '></label>';
    var col = ESP[esp].col, ferme = col && !S.param[col];
    h += ferme ? '<p class="dm-ferme">Espace ' + ESP[esp].titre.toLowerCase() + ' fermé : l\'accès sera prêt, le code partira quand vous l\'ouvrirez.</p>' : '';
    h += '<div class="dm-f-act">' + (ferme ? '' : '<button class="dm-btn dm-oui" value="envoyer">Donner l\'accès et envoyer le code</button>') +
      '<button class="dm-btn' + (ferme ? ' dm-oui' : '') + '" value="sans">Donner l\'accès sans envoyer</button></div>';
    return h;
  }
  function panneauDonner() {
    var E = espacesDonnables(); if (!E.length) return;
    var el = document.createElement('div'); el.className = 'dm-donner-p';
    var esp = (S.filtre === 'exposants' && 'exposant') || (S.filtre === 'partenaires' && 'partenaire') || (S.filtre === 'equipe' && 'equipe') || (S.filtre === 'presse' && 'presse') || E[0][0];
    if (!E.some(function (d) { return d[0] === esp; })) esp = E[0][0];
    el.innerHTML = '<p class="dm-f-aide">L\'accès passe par le même circuit que les demandes : il apparaît dans « Traitées » avec votre nom.</p>' +
      '<div class="dm-f-esp" role="radiogroup" aria-label="Espace">' + E.map(function (d) { return '<button type="button" role="radio" data-esp="' + d[0] + '" aria-checked="' + (d[0] === esp) + '">' + d[1] + '</button>'; }).join('') + '</div>' +
      '<form class="dm-f" novalidate></form>';
    var f = el.querySelector('form');
    function peindre() { f.innerHTML = champsDonner(esp); var i = f.querySelector('input[name=prenom]'); if (i) i.focus(); }
    // Adresse sans doute mal tapée (21/12/2026) : avertissement sous le champ, correction d'un clic.
    // Montré en quittant le champ (pas pendant la frappe : « gmail.co » est un passage normal vers « gmail.com »), effacé dès que c'est bon.
    function verifierAdresse(montrer) {
      var z = f.querySelector('[data-dm-sugg]'); if (!z || !f.email) return;
      var sg = suggestion(f.email.value);
      if (!sg) { z.hidden = true; z.innerHTML = ''; return; }
      if (!montrer && z.hidden) return;
      z.innerHTML = '<p><b>Adresse sans doute mal tapée.</b> «&nbsp;' + esc(sg.tape) + '&nbsp;» est une faute de frappe courante : le code risque de ne jamais arriver. Adresse probable&nbsp;: <b>' + esc(sg.email) + '</b>.</p>' +
        '<button type="button" class="dm-btn dm-petit dm-marine" data-dm-sugg-ok="' + esc(sg.email) + '">Corriger l\'adresse</button>';
      z.hidden = false;
    }
    f.addEventListener('input', function (ev) { if (ev.target.name === 'email') verifierAdresse(false); });
    f.addEventListener('focusout', function (ev) { if (ev.target.name === 'email') verifierAdresse(true); });
    f.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-dm-sugg-ok]'); if (!b) return;
      f.email.value = b.getAttribute('data-dm-sugg-ok'); verifierAdresse(false); f.email.focus();
    });
    el.querySelector('.dm-f-esp').addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-esp]'); if (!b) return; esp = b.dataset.esp;
      el.querySelectorAll('[data-esp]').forEach(function (x) { x.setAttribute('aria-checked', String(x === b)); }); peindre();
    });
    f.addEventListener('submit', async function (ev) {
      ev.preventDefault();
      var mode = ev.submitter && ev.submitter.value === 'envoyer' ? 'envoyer' : 'sans';
      var email = f.email.value.trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return toast('Adresse e-mail invalide.', 'erreur');
      if (esp === 'partenaire' && !f.cible.value) return toast('Choisissez le partenaire.', 'erreur');
      if (esp === 'presse' && !f.structure.value.trim()) return toast('Indiquez le média.', 'erreur');
      var sgd = suggestion(email); if (sgd) verifierAdresse(true);
      if (mode === 'envoyer' && !(await UI.confirmer(ev.submitter, { texte: 'Ouvrir l\'accès ?', consequence: 'Le code de connexion part maintenant à ' + email + '.' + gareAdresse(email), ok: sgd ? 'Envoyer quand même' : 'Ouvrir et envoyer' }))) return;
      if (mode === 'sans' && sgd && !(await UI.confirmer(ev.submitter, { texte: 'Garder l\'adresse ' + email + ' ?', consequence: 'L\'accès sera prêt pour cette adresse.' + gareAdresse(email), ok: 'Garder cette adresse' }))) return;
      f.querySelectorAll('button').forEach(function (b) { b.disabled = true; });
      try {
        var r = await rpc('espace_acces_donner', { p_espace: esp, p_email: email, p_prenom: f.prenom.value.trim() || null, p_nom: f.nom.value.trim() || null,
          p_structure: f.structure ? f.structure.value.trim() || null : null, p_cible: f.cible && f.cible.value ? f.cible.value : null, p_type: f.type ? f.type.value : null });
        if (mode === 'envoyer' && r && r.espace_ouvert !== false) {
          try { await window.FLORE_CODE.envoyer(email); toast('Accès ouvert. Code envoyé à ' + email, 'ok'); }
          catch (e) { toast('Accès ouvert, mais le code n\'est pas parti : ' + erreurTexte(e), 'erreur'); }
        } else toast('Accès prêt pour ' + email + '. Aucun code envoyé : « Renvoyer le code » dans Traitées.', 'ok');
        UI.panneau.fermer(); await recharger();
      } catch (e) { toast(erreurTexte(e), 'erreur'); f.querySelectorAll('button').forEach(function (b) { b.disabled = false; }); }
    });
    UI.panneau.ouvrir({ titre: 'Donner un accès', contenu: el });
    peindre();
  }

  async function refuserBase(it) {
    if (it.src === 'acces') await rpc('espace_acces_refuser', { p_demande: it.id });
    else if (it.src === 'benevole') await rpc('benevole_decider', { p_personne: it.id, p_statut: 'refuse' });
    else if (it.src === 'club') await rpc('club_decider', { p_id: it.id, p_statut: 'refuse' });
    else await rpc('presse_demande_decider', { p_id: it.id, p_statut: 'refusee' });
  }
  async function refuser(it, ancre) {
    // Administrateur complet et adresse connue : refus avec un mail relu et modifiable (19/12/2026)
    if (peutMail(it)) return panneauRefus(it, true);
    if (!(await UI.confirmer(ancre, { texte: 'Refuser la demande de ' + it.nom + ' ?', consequence: 'Aucun e-mail ne part.', danger: true, ok: 'Refuser' }))) return;
    S.occupe[it.cle] = true; rendre();
    try { await refuserBase(it); toast('Demande refusée', 'ok'); } catch (e) { toast(erreurTexte(e), 'erreur'); }
    delete S.occupe[it.cle];
    await recharger();
  }
  // ------------------------------------------------------------ Mail de refus (19/12/2026, « reste chaleureux, toujours »)
  // Le Dashboard met le mail en file (demande_refus_mail : adresse lue dans la base, demande déjà refusée) ;
  // le Mac de FLORE l'envoie de contact@ dans les 2 minutes, avec la signature, copie dans « Envoyés ».
  function peutMail(it) { return moi().admin && !moi().apercu && !!it.email && ['acces', 'benevole', 'club', 'presse'].indexOf(it.src) >= 0; }
  function mailDe(it) { return (S.mails || {})[it.src + ':' + it.id] || null; }
  function etatMail(m) {
    if (!m) return '';
    var t = m.statut === 'envoye' ? 'Mail envoyé · ' + quand(m.envoye_le) : m.statut === 'echec' ? 'Mail non parti' : m.statut === 'annule' ? 'Mail annulé' : 'Mail en cours d\'envoi';
    return '<small class="dm-etat-mail dm-mail-' + m.statut + '">' + t + '</small>';
  }
  var RAISONS = [
    ['theme', 'Pas lié au sans gluten ni au sans lactose', 'Pour cette première édition, nos stands sont réservés à l\'alimentaire et aux produits liés au sans gluten et au sans lactose. Nous ne pouvons donc pas vous accueillir cette fois-ci.'],
    ['complet', 'Déjà beaucoup de stands proches', 'Pour cette première édition, nous avons déjà plusieurs stands très proches du vôtre, et nous tenons à garder de la variété pour les festivaliers. Nous ne pouvons donc pas vous accueillir cette fois-ci.'],
    ['libre', 'Sans raison précise', 'Après avoir regardé votre demande avec attention, nous ne pouvons pas vous proposer de stand pour cette première édition.']
  ];
  function modeleRefus(it, raison) {
    var p = String(it.prenom || '').trim(), bonjour = 'Bonjour' + (p ? ' ' + p.charAt(0).toUpperCase() + p.slice(1) : '') + ',';
    var esp = it.espace, objet, corps;
    if (esp === 'exposant') {
      var r = RAISONS.filter(function (x) { return x[0] === raison; })[0] || RAISONS[0];
      objet = 'Votre demande de stand à FLORE';
      corps = ['Merci beaucoup pour votre demande de stand et pour l\'intérêt que vous portez à FLORE, ça nous fait vraiment plaisir.', r[2],
        'Nous en sommes sincèrement désolés et nous vous souhaitons une très belle continuation.'];
    } else if (esp === 'partenaire') {
      objet = 'Votre demande d\'espace partenaire FLORE';
      corps = ['Merci beaucoup pour votre message et pour l\'intérêt que vous portez à FLORE.',
        'L\'espace partenaire est réservé aux marques qui accompagnent déjà le festival : nous ne pouvons donc pas vous l\'ouvrir pour le moment.',
        'Si vous avez envie d\'en parler, il vous suffit de répondre à ce mail, nous vous lirons avec plaisir.'];
    } else if (esp === 'club') {
      objet = 'Votre demande au Club FLORE';
      corps = ['Merci beaucoup pour votre demande et pour votre envie de parler de FLORE autour de vous.',
        'Nous ne pouvons pas y donner suite pour cette première édition, et nous en sommes sincèrement désolés.',
        'Merci encore pour votre soutien, il compte beaucoup pour nous.'];
    } else if (esp === 'presse') {
      objet = 'Votre demande d\'accès presse FLORE';
      corps = ['Merci pour votre demande d\'accès presse et pour l\'intérêt que vous portez à FLORE.',
        'Nous ne pouvons pas y donner suite pour le moment.',
        'Si vous préparez un sujet sur le festival, nous restons bien sûr à votre disposition par retour de mail pour toute information ou tout visuel.'];
    } else {
      objet = 'Votre demande pour rejoindre l\'équipe FLORE';
      corps = ['Merci du fond du cœur pour votre envie de rejoindre l\'équipe de FLORE.',
        'Pour cette première édition, nous ne pouvons pas donner suite à votre demande, et nous en sommes vraiment désolés.',
        'Merci encore d\'avoir pensé à nous, ça nous fait chaud au cœur.'];
    }
    return { objet: objet, texte: [bonjour].concat(corps, ['Belle journée,']).join('\n\n') };
  }
  function panneauRefus(it, aRefuser) {
    var raison = 'theme', m = modeleRefus(it, raison), el = document.createElement('div');
    el.className = 'dm-refus-p';
    el.innerHTML = '<p class="dm-f-aide">' + (aRefuser ? 'La demande est refusée, puis le' : 'Le') + ' mail part de contact@ dans les 2 minutes, avec la signature FLORE. Une copie est rangée dans « Envoyés ».</p>' +
      (it.espace === 'exposant' ? '<div class="dm-f-esp dm-raisons" role="radiogroup" aria-label="Raison">' + RAISONS.map(function (x) { return '<button type="button" role="radio" data-raison="' + x[0] + '" aria-checked="' + (x[0] === raison) + '">' + x[1] + '</button>'; }).join('') + '</div>' : '') +
      '<form class="dm-f" novalidate>' +
      '<p class="dm-f-a"><span>À</span><b>' + esc(it.email) + '</b></p>' +
      (suggestion(it.email) ? '<div class="dm-alerte" role="alert"><p><b>Adresse sans doute mal tapée.</b> «&nbsp;' + esc(suggestion(it.email).tape) + '&nbsp;» est une faute de frappe courante : ce mail ne sera sans doute pas livré.</p></div>' : '') +
      '<label>Objet<input name="objet" maxlength="200" required value="' + esc(m.objet) + '"></label>' +
      '<label>Message<textarea name="texte" rows="13" maxlength="4000" required>' + esc(m.texte) + '</textarea></label>' +
      '<div class="dm-f-act"><button class="dm-btn dm-marine" value="mail">' + (aRefuser ? 'Refuser et envoyer le mail' : 'Envoyer le mail') + '</button>' +
      (aRefuser ? '<button class="dm-btn" value="sans">Refuser sans mail</button>' : '') + '</div></form>';
    var f = el.querySelector('form'), touche = false;
    f.texte.addEventListener('input', function () { touche = true; });
    var rs = el.querySelector('.dm-raisons');
    if (rs) rs.addEventListener('click', async function (ev) {
      var b = ev.target.closest('[data-raison]'); if (!b) return;
      var nouv = modeleRefus(it, b.dataset.raison);
      if (touche && f.texte.value !== modeleRefus(it, raison).texte && !(await UI.confirmer(null, { texte: 'Remplacer le message que vous avez modifié ?', consequence: 'Le texte prévu pour cette raison prend sa place.', ok: 'Remplacer' }))) return;
      raison = b.dataset.raison; touche = false; f.texte.value = nouv.texte;
      rs.querySelectorAll('[data-raison]').forEach(function (x) { x.setAttribute('aria-checked', String(x === b)); });
    });
    f.addEventListener('submit', async function (ev) {
      ev.preventDefault();
      var mode = ev.submitter && ev.submitter.value === 'sans' ? 'sans' : 'mail', objet = f.objet.value.trim(), texte = f.texte.value.trim();
      if (mode === 'mail' && (!objet || !texte)) return toast('L\'objet et le message sont obligatoires.', 'erreur');
      f.querySelectorAll('button').forEach(function (b) { b.disabled = true; });
      S.occupe[it.cle] = true;
      var refusee = !aRefuser;
      try {
        if (aRefuser) { await refuserBase(it); refusee = true; }
        if (mode === 'mail') { await rpc('demande_refus_mail', { p_source: it.src, p_id: it.id, p_objet: objet, p_texte: texte }); toast((aRefuser ? 'Demande refusée. ' : '') + 'Le mail part de contact@ dans les 2 minutes.', 'ok'); }
        else toast('Demande refusée, sans mail.', 'ok');
        UI.panneau.fermer();
      } catch (e) {
        toast((refusee && aRefuser ? 'Demande refusée, mais le mail n\'est pas parti : ' : '') + erreurTexte(e), 'erreur');
        if (refusee && aRefuser) UI.panneau.fermer(); else f.querySelectorAll('button').forEach(function (b) { b.disabled = false; });
      }
      delete S.occupe[it.cle];
      await recharger();
    });
    UI.panneau.ouvrir({ titre: (aRefuser ? 'Refuser la demande de ' : 'Mail à ') + it.nom, contenu: el });
  }
  // ------------------------------------------------------------ Revenir en arrière (15/12) : réexaminer un refus, retirer un accès
  async function reexaminer(it, ancre) {
    if (!(await UI.confirmer(ancre, { texte: 'Réexaminer la demande de ' + it.nom + ' ?', consequence: 'Elle revient dans « À traiter », sans aucun e-mail.', ok: 'Réexaminer' }))) return;
    S.occupe[it.cle] = true; rendre();
    try {
      if (it.src === 'acces') await rpc('espace_acces_reexaminer', { p_demande: it.id });
      else if (it.src === 'benevole') await rpc('benevole_decider', { p_personne: it.id, p_statut: 'candidat' });
      else if (it.src === 'club') await rpc('club_decider', { p_id: it.id, p_statut: 'candidat' });
      else await rpc('presse_demande_decider', { p_id: it.id, p_statut: 'nouvelle' });
      toast('Demande remise à traiter', 'ok');
    } catch (e) { toast(erreurTexte(e), 'erreur'); }
    delete S.occupe[it.cle];
    await recharger();
  }
  var RETIRER = {
    exposant: 'Son adresse quitte la fiche exposant (fermée si c\'était la dernière), sans aucun e-mail.',
    partenaire: 'Son adresse quitte la fiche partenaire (fermée si c\'était la dernière), sans aucun e-mail.',
    equipe: 'La personne quitte l\'équipe avec ses créneaux et son rôle de responsable, sans aucun e-mail.',
    benevole: 'La personne quitte l\'équipe avec ses créneaux et son rôle de responsable, sans aucun e-mail.',
    club: 'Le membre quitte le Club Influence et son espace se ferme, sans aucun e-mail.',
    presse: 'Son espace presse se ferme (toutes ses demandes acceptées), sans aucun e-mail.'
  };
  async function retirerAcces(it, ancre) {
    if (!(await UI.confirmer(ancre, { texte: 'Retirer l\'accès de ' + it.nom + ' ?', consequence: RETIRER[it.espace], danger: true, ok: 'Retirer l\'accès' }))) return;
    S.occupe[it.cle] = true; rendre();
    try {
      if (it.src === 'acces') await rpc('espace_acces_retirer', { p_demande: it.id });
      else if (it.src === 'benevole') await rpc('benevole_decider', { p_personne: it.id, p_statut: 'retire' });
      else if (it.src === 'club') await rpc('club_decider', { p_id: it.id, p_statut: 'retire' });
      else await rpc('presse_acces_retirer', { p_email: it.email });
      toast('Accès retiré. « Réexaminer » le rend possible.', 'ok');
    } catch (e) { toast(erreurTexte(e), 'erreur'); }
    delete S.occupe[it.cle];
    await recharger();
  }
  async function recharger() { try { await lire(); } catch (e) { /* garder l'écran */ } rendre(); }

  var lie = false;
  function lier() {
    if (lie) return; lie = true;
    document.addEventListener('change', function (ev) { var l = ev.target.closest('.dm-sel select'); if (l) l.previousElementSibling.textContent = texteChoisi(l); var s = ev.target.closest('[data-dm-choix]'); if (s) { S.choix[s.getAttribute('data-dm-choix')] = s.value || null; rendre(); } });
    document.addEventListener('toggle', function (ev) {
      if (!S.ouverte || !ev.target.matches) return;
      if (ev.target.matches('.dm-suivies')) S.suiviOuvert = ev.target.open;
      else if (ev.target.matches('.dm-traitees')) S.traitees = ev.target.open;
    }, true);
    document.addEventListener('click', async function (ev) {
      var es = ev.target.closest('[data-dm-esp]'); if (es) { S.espaceChoisi[es.getAttribute('data-cle')] = es.getAttribute('data-dm-esp'); rendre(); return; }
      var fl = ev.target.closest('[data-dm-filtre]'); if (fl) { S.filtre = fl.getAttribute('data-dm-filtre'); rendre(); return; }
      var b = ev.target.closest('[data-dm]'); if (!b || !$('#dm-vue') || !$('#dm-vue').contains(b)) return;
      var a = b.getAttribute('data-dm'), it = trouver(b.getAttribute('data-cle'));
      if (a === 'inter') {
        var o = !S.param.demandes_acces_ouvertes;
        // Pastille de l'en-tête : la confirmation s'ouvre en fenêtre, l'en-tête ne bouge pas
        if (!(await UI.confirmer(null, o
          ? { texte: 'Activer « Demander l\'accès » sur les pages de connexion ?', consequence: 'Les visiteurs pourront laisser leur adresse ; rien ne leur est envoyé sans votre clic.', ok: 'Activer' }
          : { texte: 'Désactiver « Demander l\'accès » ?', consequence: 'Les pages de connexion n\'acceptent plus de demande : elles affichent seulement « Écrivez-nous à contact@ ». Les accès déjà ouverts ne changent pas.', ok: 'Désactiver' }))) return;
        b.disabled = true;
        var r = await api.client.from('parametres').update({ demandes_acces_ouvertes: o }).eq('id', true).select('demandes_acces_ouvertes');
        if (r.error || !(r.data || []).length) { toast(r.error ? erreurTexte(r.error) : 'Rien n\'a été enregistré : droits insuffisants ou réglages introuvables.', 'erreur'); b.disabled = false; return; }
        S.param.demandes_acces_ouvertes = o; toast(o ? '« Demander l\'accès » activé' : '« Demander l\'accès » désactivé', 'ok'); rendre(); return;
      }
      if (a === 'expo') {
        var ox = !S.param.ouverture_exposants;
        if (!(await UI.confirmer(null, ox
          ? { texte: 'Activer les espaces exposants ?', consequence: 'Chaque demande d\'exposant que vous validerez ouvrira son espace et lui enverra son code. Rien ne part sans votre clic.', ok: 'Activer' }
          : { texte: 'Désactiver les espaces exposants ?', consequence: 'Mise en attente : les espaces déjà ouverts le restent, aucune nouvelle ouverture possible.', ok: 'Désactiver' }))) return;
        b.disabled = true;
        try { await rpc('ouverture_exposants_regler', { p_ouvert: ox }); S.param.ouverture_exposants = ox; toast(ox ? 'Espaces exposants activés' : 'Espaces exposants désactivés (en attente)', 'ok'); rendre(); }
        catch (e) { toast(erreurTexte(e), 'erreur'); b.disabled = false; }
        return;
      }
      if (a === 'donner') return panneauDonner();
      if (!it) return;
      if (a === 'corriger') { var sg = suggestion(it.email); if (sg && peutCorriger(it)) { S.corrige[it.cle] = sg.email; rendre(); } return; }
      if (a === 'reprendre') { (S.repris = S.repris || {})[it.cle] = 1; await recharger(); return; }
      if (a === 'decorriger') { delete S.corrige[it.cle]; rendre(); return; }
      if (a === 'lire') { S.lus[it.cle] = !S.lus[it.cle]; rendre(); var lu = document.querySelector('[data-dm="lire"][data-cle="' + it.cle + '"]'); if (lu) lu.focus({ preventScroll: true }); return; }
      if (a === 'valider') return valider(it, b);
      if (a === 'refuser') return refuser(it, b);
      if (a === 'mail') return peutMail(it) ? panneauRefus(it, false) : null;
      if (a === 'reexaminer') return reexaminer(it, b);
      if (a === 'retirer') return retirerAcces(it, b);
      if (a === 'code') {
        if (!(await UI.confirmer(b, { texte: 'Renvoyer un code de connexion à ' + it.email + ' ?', consequence: 'L\'e-mail part maintenant de contact@.' + gareAdresse(it.email), ok: suggestion(it.email) ? 'Envoyer quand même' : 'Envoyer' }))) return;
        b.disabled = true;
        try { await window.FLORE_CODE.envoyer(it.email); toast('Code envoyé à ' + it.email, 'ok'); } catch (e) { toast(erreurTexte(e), 'erreur'); }
        b.disabled = false;
      }
    });
  }

  async function ouvrir() {
    S.ouverte = true; window.scrollTo(0, 0);
    $('#vue').innerHTML = '<div id="dm-vue" class="dm-vue"></div>';
    lier();
    var v = $('#dm-vue'); if (UI && UI.squelette) UI.squelette(v, 4); else v.textContent = 'Chargement…';
    try { await lire(); }
    catch (e) { if (UI && UI.erreurBloc) UI.erreurBloc(v, { texte: 'Impossible de lire les demandes. ' + erreurTexte(e), reessayer: ouvrir }); return; }
    rendre();
  }
  async function demarrer() { try { await lire(); } catch (e) { /* la pastille attendra */ } }

  window.QG_DEMANDES = {
    ouvrir: ouvrir, demarrer: demarrer,
    aTraiter: function () { return aTraiter().concat(S.pourEquipe || []); },
    quitter: function () { S.ouverte = false; },
    reinitialiser: function () { S.ouverte = false; S.items = []; S.filtre = 'tout'; S.choix = {}; S.corrige = {}; S.trouvees = {}; S.lus = {}; S.traitees = null; S.repris = {}; S.suiviOuvert = false; }
  };
})();
