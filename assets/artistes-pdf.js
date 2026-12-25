// FLORE 2027 · Dashboard · Artistes : documents PDF (feuille de route, fiche technique, synthèse, rider technique global)
// Les PDF se construisent dans le navigateur avec jsPDF 2.5.1 et jspdf-autotable (CDN, chargés à la demande), en texte
// (lisible, cherchable), typo Inter (assets/fonts/Inter-*.ttf), design « régie » : papier blanc, marine pour la structure.
// Tout se lit dans les tables communes avec les droits de la personne connectée : artistes_liste() (horaires, sans notes),
// artistes (fiche_tech, seulement avec la rubrique artistes), artistes_logistique, artistes_docs (riders), et le document
// du directeur technique (outils_docs « technique-rider », rubrique technique). La base décide ; ici, rien n'est écrit.
// Aucun montant d'artiste, sauf dans la synthèse « avec le budget » (droit artistes_contrats, lignes comptées de
// artistes_couts). Aucune donnée réelle dans ce fichier.
// Balances et line checks (Morgan, 20/12/2026) : hypothèses de travail, à caler avec le directeur technique. Dans les documents
// internes, elles portent la mention « hypothèse » ; dans la feuille de route remise à l'artiste, aucune heure de balance
// n'apparaît (« horaire communiqué par notre direction technique »).
// Les PDF s'ouvrent dans la visionneuse du QG (FLORE_UI.visionneuse), jamais en téléchargement direct.
(function () {
  'use strict';
  var api = window.FLORE_API;
  var VERSION_POLICES = '20261215r';
  var LIBS = {
    jspdf: 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
    autotable: 'https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js'
  };
  var JOUR_J = '2027-04-17';
  var JOURS = { vendredi: '2027-04-16', samedi: '2027-04-17', line_check: '2027-04-17' };
  var LIEU = 'Ainterexpo, 25 avenue du Maréchal Juin, 01000 Bourg-en-Bresse';
  var ORGA = 'Association MG Entertainment';
  var CONTACT_FLORE = 'contact@flore-festival.fr';
  var OUVERTURE = '11:00', FERMETURE = '22:00';
  // Couleurs « régie » (assets/admin.css) : marine pour la structure ; pas de lime sur le papier (réservé aux actions)
  var MARINE = [21, 57, 91], TEXTE = [18, 38, 61], DOUX = [78, 95, 114], TRAIT = [201, 193, 177];
  var TH = [245, 241, 232], VOILE = [228, 239, 248], A_VALIDER = [252, 236, 214], GRIS = [84, 98, 114], MANQUE = [253, 226, 221], ROUGE = [150, 38, 28];
  var ZONES = { loges: 'Loges', backstage: 'Backstage', scene: 'Scène' };
  var STATUTS = { pressenti: 'Pressenti', option: 'En option', confirme: 'Confirmé', contrat_signe: 'Confirmé', annule: 'Annulé' };
  var CAT_COUT = [['cachet', 'Cachet'], ['charges', 'Charges'], ['hebergement', 'Héberg.'], ['transport', 'Transport'], ['repas', 'Repas'], ['technique', 'Technique'], ['autre', 'Autre']];
  var MONTANT = /\d[\d\s\u00a0\u202f.,]*\s*k?\u20ac|\u20ac\s*\d|\d\s*(euros?|eur)\b/i;

  // ================================================================== Outils
  function moi() { return (window.QG && window.QG.moi) || { admin: false, acces: [] }; }
  function peut(rubrique, niveau) {
    var m = moi();
    if (m.admin) return true;
    return (m.acces || []).some(function (a) { return a.rubrique === rubrique && !a.cible && (a.niveau === 'ecriture' || niveau !== 'ecriture'); });
  }
  function pad(n) { return String(n).padStart(2, '0'); }
  function hhmm(v) { var m = /^(\d{1,2}):(\d{2})/.exec(String(v || '')); return m ? pad(Number(m[1])) + ':' + m[2] : null; }
  function hm(v) { var x = hhmm(v); return x ? Number(x.slice(0, 2)) + 'h' + x.slice(3) : ''; }
  function minutes(v) { var x = hhmm(v); return x ? Number(x.slice(0, 2)) * 60 + Number(x.slice(3)) : null; }
  function depuisMinutes(m) { return pad(Math.floor(m / 60)) + ':' + pad(m % 60); }
  function duree(m) { return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + pad(m % 60) : ''); }
  function confirme(s) { return s === 'confirme' || s === 'contrat_signe'; }
  function jourLong(d) {
    var s = new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    return s.toUpperCase();
  }
  function jourCourt(d) { return d ? new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }).replace('.', '') : ''; }
  function chiffres(s) { return String(s || '').replace(/[^0-9]/g, '').replace(/^33/, '0').replace(/^0+/, ''); }
  function numeros(s) { return String(s || '').split(/[·,;/]/).map(chiffres).filter(Boolean); }
  function norm(s) { return String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }

  /** Texte imprimable : sans tiret long ni moyen, sans « tête d'affiche », limité aux caractères de la police. */
  function texte(s) {
    s = String(s == null ? '' : s).normalize('NFC');
    s = s.replace(/(\d{1,2}[:h]\d{2})\s*[\u2013\u2014-]\s*(\d{1,2}[:h]\d{2})/g, '$1 à $2');
    s = s.replace(/(v)u son statut de t[êe]te d'affiche/gi, '$1u sa place à l\'affiche').replace(/t[êe]te d'affiche/gi, 'à l\'affiche');
    s = s.replace(/\s[\u2013\u2014]\s/g, ', ').replace(/[\u2013\u2014]/g, '-');
    s = s.replace(/[\u202f\u2009]/g, '\u00a0').replace(/\u2019/g, '\'');
    return s.replace(/[^\n\x20-\x7e\xa0-\u017f\u2018\u201c\u201d\u2026\u20ac\u2022\u2192]/g, '');
  }
  // Une cellule des anciens documents : texte ou [texte, 1] (point à valider)
  function valeur(v) { return Array.isArray(v) ? v[0] : v; }
  function aValider(v) { return Array.isArray(v) && !!v[1]; }

  // Empreintes : si le fichier extérieur change d'un seul octet, le navigateur le refuse
  var EMPREINTES = { 'jspdf.umd.min.js': 'sha384-JcnsjUPPylna1s1fvi1u12X5qjY5OL56iySh75FdtrwhO/SWXgMjoVqcKyIIWOLk', 'jspdf.plugin.autotable.min.js': 'sha384-fCAW/rDWORTbQXSiB7mOg0QtQ5c+r0f544y6XoKjuVva0nMBlCpNUjiFeG5iMdS3' };
  function chargerScript(src) {
    chargerScript.cache = chargerScript.cache || {};
    if (!chargerScript.cache[src]) chargerScript.cache[src] = new Promise(function (ok, ko) {
      var s = document.createElement('script'); s.src = src; s.integrity = EMPREINTES[src.split('/').pop()] || ''; s.crossOrigin = 'anonymous'; s.onload = ok;
      s.onerror = function () { delete chargerScript.cache[src]; ko(new Error('Bibliothèque PDF indisponible. Vérifiez votre connexion.')); };
      document.head.appendChild(s);
    });
    return chargerScript.cache[src];
  }
  function enBase64(buf) {
    var o = new Uint8Array(buf), s = '', pas = 0x8000;
    for (var i = 0; i < o.length; i += pas) s += String.fromCharCode.apply(null, o.subarray(i, i + pas));
    return btoa(s);
  }
  var ressources = null;
  function preparer() {
    if (ressources) return ressources;
    var lire = function (u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error('Police indisponible'); return r.arrayBuffer(); }); };
    ressources = Promise.all([
      chargerScript(LIBS.jspdf).then(function () { return chargerScript(LIBS.autotable); }),
      lire('assets/fonts/Inter-Regular.ttf?v=' + VERSION_POLICES).then(enBase64),
      lire('assets/fonts/Inter-Bold.ttf?v=' + VERSION_POLICES).then(enBase64),
      fetch('assets/logo-flore-blanc.png').then(function (r) { return r.ok ? r.blob() : null; }).then(function (b) {
        return b ? new Promise(function (ok) { var f = new FileReader(); f.onload = function () { ok(f.result); }; f.onerror = function () { ok(null); }; f.readAsDataURL(b); }) : null;
      }).catch(function () { return null; })
    ]).then(function (r) { return { regulier: r[1], gras: r[2], logo: r[3] }; });
    ressources.catch(function () { ressources = null; });
    return ressources;
  }
  function telecharger(blob, nom) {
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nom;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  }

  // ================================================================== Lecture (avec les droits de la personne connectée)
  var vide = Promise.resolve({ data: [] });
  /** Line-up et logistique : ce que la personne a le droit de lire, sans aucun montant. */
  async function lireBase() {
    var c = api.client, art = peut('artistes', 'lecture');
    var log = art || peut('artistes_logistique', 'lecture');
    var docs = art || peut('technique', 'lecture') || peut('artistes_contrats', 'lecture');
    var r = await Promise.all([
      c.rpc('artistes_liste'),
      // Jamais « donnees », « note » ni les montants : seulement la scène, le rider et les heures d'arrivée et d'installation
      art ? c.from('artistes').select('id,scene,fiche_tech,horaires') : vide,
      log ? c.from('artistes_logistique').select('*') : vide,
      docs ? c.from('artistes_docs').select('id,artiste_id,categorie,titre,date_doc,chemin,type_mime').eq('categorie', 'rider').order('ordre') : vide
    ]);
    if (r[0].error) throw r[0].error;
    var B = { liste: (r[0].data || []).filter(function (a) { return a.statut !== 'annule'; }), art: {}, log: {}, docs: {} };
    (r[1].error ? [] : r[1].data || []).forEach(function (a) {
      var H = a.horaires || {};
      B.art[a.id] = { scene: a.scene, fiche_tech: Array.isArray(a.fiche_tech) ? a.fiche_tech : [], arr: hhmm(H.arr), inst: hhmm(H.inst) };
    });
    (r[2].error ? [] : r[2].data || []).forEach(function (g) { B.log[g.artiste_id] = g; });
    (r[3].error ? [] : r[3].data || []).forEach(function (d) { (B.docs[d.artiste_id] = B.docs[d.artiste_id] || []).push(d); });
    B.lit = { art: art && !r[1].error, log: log && !r[2].error };
    return B;
  }
  var riderCache = null;
  /** Document du directeur technique (rider global) : rubrique technique seulement. */
  async function lireRider() {
    if (!peut('technique', 'lecture')) return null;
    if (riderCache && Date.now() - riderCache.t < 30000) return riderCache.d;
    var r = await api.client.from('outils_docs').select('donnees').eq('outil', 'technique-rider').eq('chemin', 'donnees').eq('doc_id', 'rider').maybeSingle();
    var d = !r.error && r.data ? r.data.donnees || null : null;
    riderCache = { t: Date.now(), d: d };
    return d;
  }

  // ================================================================== Modèle commun
  function trierParPassage(L) {
    return L.slice().sort(function (a, b) {
      var x = hhmm(a.passage_debut) || '99', y = hhmm(b.passage_debut) || '99';
      return x < y ? -1 : x > y ? 1 : (a.ordre || 0) - (b.ordre || 0);
    });
  }
  function scene(l, B) {
    var a = B.art[l.id] || {}, ft = (a.fiche_tech || []).find(function (r) { return Array.isArray(r) && /^sc[eè]ne$/i.test(r[0] || ''); });
    return l.scene || a.scene || (ft && ft[1]) || 'Scène du festival';
  }
  function lignesRider(l, B) {
    var a = B.art[l.id] || {};
    // Une ligne qui contiendrait un montant ne sort jamais dans un document technique
    return (a.fiche_tech || []).filter(function (r) { return Array.isArray(r) && r[0] && !MONTANT.test(String(r[1] || '')) && !/cachet/i.test(String(r[0])); });
  }
  // Entrée du document technique (synthèse plateau) pour un artiste : même identifiant, ou identifiant composé (« a-b »)
  function entreeTech(l, R) {
    var M = (R && R.TECH_MATRIX) || [];
    return M.find(function (m) { return m.id === l.slug; }) ||
      M.find(function (m) { return m.id && m.id.split('-').length > 1 && (m.id.indexOf(l.slug + '-') === 0 || m.id.slice(-(l.slug.length + 1)) === '-' + l.slug); }) || null;
  }
  function marque(statut) { return confirme(statut) ? '' : ' (' + (STATUTS[statut] || statut || '').toLowerCase() + ')'; }

  /** Contacts du document technique : ceux de FLORE (organisation, régie) et ceux d'un artiste. */
  function contactsTech(R, B) {
    var C = (R && R.TECH_CONTACTS) || [], noms = B.liste.map(function (l) { return norm(l.nom); });
    return C.map(function (r) { return { c: (r.c || []).map(valeur), k: r.k }; }).filter(function (r) { return r.c[0]; }).map(function (r) {
      var role = norm(r.c[0]);
      r.artiste = B.liste.find(function (l) { return role.indexOf(norm(l.nom)) >= 0; }) || null;
      r.autres = /autres artistes/.test(role);
      r.flore = !r.artiste && !r.autres && !noms.some(function (n) { return role.indexOf(n) >= 0; });
      return r;
    });
  }
  function contactsFlore(R, B) {
    var L = contactsTech(R, B).filter(function (r) { return r.flore; }).map(function (r) { return [r.c[0], r.c[1] || '', r.c[2] || '', r.c[3] || '']; });
    if (!L.some(function (r) { return r[3] === CONTACT_FLORE; })) L.push(['Organisation FLORE', '', '', CONTACT_FLORE]);
    return L;
  }
  function contactsArtiste(l, R, B) {
    var g = B.log[l.id] || {}, L = [], vus = {};
    contactsTech(R, B).filter(function (r) { return r.artiste && r.artiste.id === l.id; }).forEach(function (r) {
      L.push([r.c[0], r.c[1] || '', r.c[2] || '', r.c[3] || '']); numeros(r.c[2]).forEach(function (x) { vus[x] = 1; }); vus[norm(r.c[1])] = 1;
    });
    if (g.contact_nom || g.contact_tel) {
      if (!(g.contact_tel && vus[chiffres(g.contact_tel)])) L.push(['Contact sur place', g.contact_nom || '', g.contact_tel || '', '']);
    }
    accompagnants(g).forEach(function (p) {
      if (!vus[norm(p.nom)] && !L.some(function (x) { return norm(x[1]).indexOf(norm(p.nom)) >= 0; })) L.push([p.role || 'Accompagnant', p.nom, '', '']);
    });
    return L;
  }
  function accompagnants(g) { return Array.isArray(g && g.accompagnants_liste) ? g.accompagnants_liste.filter(function (p) { return p && p.nom; }) : []; }

  // Le programme d'un artiste, jour par jour (feuille de route)
  function programme(l, B) {
    var g = B.log[l.id] || {}, a = B.art[l.id] || {}, E = [], sc = scene(l, B);
    var lieu = function (m, x) { return [m, x].filter(Boolean).join(', '); };
    if (hhmm(g.arrivee_heure)) E.push({ d: g.arrivee_date || JOUR_J, h: hhmm(g.arrivee_heure), q: 'Arrivée' + (lieu(g.arrivee_moyen, g.arrivee_lieu) ? ' · ' + lieu(g.arrivee_moyen, g.arrivee_lieu) : '') + (g.arrivee_date ? '' : ' (jour à confirmer)') });
    else if (a.arr) E.push({ d: JOUR_J, h: a.arr, q: 'Arrivée sur site, retrait des bracelets' });
    if (a.inst) E.push({ d: JOUR_J, h: a.inst, q: 'Déchargement terminé, installation sur scène' });
    // Balances et line check : aucune heure n'est donnée à l'artiste tant que la direction technique ne l'a pas calée
    if (hhmm(l.balance_debut) || sansHeure(l)) E.push({ d: JOURS[l.balance_jour] || JOUR_J, h: null, q: (l.balance_jour === 'line_check' ? 'Line check sur scène' : 'Balance, ' + sc) + (sansHeure(l) ? ', le matin avant l\'ouverture' : '') + ' : horaire communiqué par notre direction technique', cal: true });
    if (hhmm(l.line_check)) E.push({ d: JOUR_J, h: null, q: 'Line check pendant le changement de plateau : horaire communiqué par notre direction technique', cal: true });
    E.push({ d: JOUR_J, h: OUVERTURE, q: 'Ouverture des portes au public', rep: true });
    if (hhmm(l.passage_debut)) {
      var rdv = minutes(l.passage_debut) - 15;
      E.push({ d: JOUR_J, h: depuisMinutes(rdv), q: 'Rendez-vous backstage' });
      E.push({ d: JOUR_J, h: hhmm(l.passage_debut), q: 'VOTRE PASSAGE · ' + sc + (l.passage_duree ? ' · set de ' + l.passage_duree : ''), k: 2 });
      if (hhmm(l.passage_fin)) E.push({ d: JOUR_J, h: hhmm(l.passage_fin), q: 'Fin du set, plateau libéré' });
    }
    E.push({ d: JOUR_J, h: FERMETURE, q: 'Fin du festival', rep: true });
    if (hhmm(g.depart_heure)) E.push({ d: g.depart_date || JOUR_J, h: hhmm(g.depart_heure), q: 'Départ' + (lieu(g.depart_moyen, g.depart_lieu) ? ' · ' + lieu(g.depart_moyen, g.depart_lieu) : '') + (g.depart_date ? '' : ' (jour à confirmer)') });
    // Sans heure : en tête du jour concerné
    return E.sort(function (x, y) { return x.d < y.d ? -1 : x.d > y.d ? 1 : !x.h !== !y.h ? (x.h ? 1 : -1) : x.h < y.h ? -1 : x.h > y.h ? 1 : (x.rep ? -1 : 1); });
  }

  // ================================================================== Mise en page
  function nouveau(R, paysage) {
    var jsPDF = window.jspdf.jsPDF, d = new jsPDF({ unit: 'mm', format: 'a4', orientation: paysage ? 'l' : 'p' });
    d.addFileToVFS('Inter-Regular.ttf', R.regulier); d.addFont('Inter-Regular.ttf', 'Inter', 'normal');
    d.addFileToVFS('Inter-Bold.ttf', R.gras); d.addFont('Inter-Bold.ttf', 'Inter', 'bold');
    d.setFont('Inter', 'normal');
    d.setProperties({ title: 'FLORE Festival 2027', creator: 'FLORE · Dashboard' });
    return { doc: d, W: paysage ? 297 : 210, H: paysage ? 210 : 297, M: 14, y: 14, logo: R.logo, paysage: !!paysage };
  }
  function place(P, h) { if (P.y + h > P.H - 18) { P.doc.addPage('a4', P.paysage ? 'l' : 'p'); P.y = 16; } }
  function entete(P, titre, qui, meta) {
    var d = P.doc, M = P.M, y = 12;
    d.setFillColor.apply(d, MARINE); d.roundedRect(M, y, 36, 17, 1.2, 1.2, 'F');
    if (P.logo) { try { d.addImage(P.logo, 'PNG', M + 4, y + 2.4, 28, 12.13); } catch (e) { /* logo illisible */ } }
    var x = M + 42;
    d.setFont('Inter', 'normal'); d.setFontSize(8.5); d.setTextColor.apply(d, DOUX); d.text('FLORE FESTIVAL 2027 · 1re édition', x, y + 3.6);
    d.setFont('Inter', 'bold'); d.setFontSize(19); d.setTextColor.apply(d, MARINE); d.text(texte(titre), x, y + 11.2);
    if (qui) {
      d.setFontSize(10.5); d.setTextColor.apply(d, TEXTE);
      if (qui.lib) { d.setFont('Inter', 'normal'); d.text(texte(qui.lib), x, y + 16.6); x += d.getTextWidth(texte(qui.lib)) + 1.2; }
      d.setFont('Inter', 'bold'); d.text(texte(qui.nom || ''), x, y + 16.6);
      if (qui.note) { var xn = x + d.getTextWidth(texte(qui.nom || '')) + 2; d.setFont('Inter', 'normal'); d.setTextColor.apply(d, DOUX); d.text(texte(qui.note), xn, y + 16.6); }
    }
    y += 21;
    d.setDrawColor.apply(d, MARINE); d.setLineWidth(0.3); d.line(M, y, P.W - M, y);
    y += 5;
    (meta || [['Date', 'Samedi 17 avril 2027'], ['Lieu', LIEU], ['Organisateur', ORGA]]).forEach(function (m) {
      d.setFont('Inter', 'normal'); d.setFontSize(9.5); d.setTextColor.apply(d, DOUX); d.text(texte(m[0]) + ' :', M, y);
      d.setFont('Inter', 'bold'); d.setTextColor.apply(d, TEXTE); d.text(texte(m[1]), M + d.getTextWidth(texte(m[0]) + ' : ') + 0.5, y);
      y += 4.8;
    });
    P.y = y + 2;
  }
  function petitTitre(P, titre, note) {
    var d = P.doc;
    d.setFont('Inter', 'bold'); d.setFontSize(16); d.setTextColor.apply(d, MARINE); d.text(texte(titre), P.M, 18);
    if (note) { d.setFont('Inter', 'normal'); d.setFontSize(9); d.setTextColor.apply(d, DOUX); d.text(texte(note), P.W - P.M, 18, { align: 'right' }); }
    d.setDrawColor.apply(d, MARINE); d.setLineWidth(0.3); d.line(P.M, 21, P.W - P.M, 21);
    P.y = 26;
  }
  function section(P, titre) {
    place(P, 30);
    var d = P.doc;
    d.setFont('Inter', 'bold'); d.setFontSize(10.5); d.setTextColor.apply(d, MARINE); d.text(texte(titre), P.M, P.y + 3.5);
    P.y += 6;
  }
  function paragraphe(P, t, o) {
    o = o || {};
    var d = P.doc, L;
    d.setFont('Inter', o.gras ? 'bold' : 'normal'); d.setFontSize(o.taille || 8.8); d.setTextColor.apply(d, o.couleur || DOUX);
    L = d.splitTextToSize(texte(t), P.W - 2 * P.M);
    place(P, L.length * 4 + 2);
    d.text(L, P.M, P.y + 3); P.y += L.length * (o.taille || 8.8) * 0.42 + 3;
  }
  var STYLE = { font: 'Inter', fontSize: 9, textColor: TEXTE, lineColor: [170, 163, 150], lineWidth: 0.2, cellPadding: { top: 1.6, bottom: 1.6, left: 2.2, right: 2.2 }, valign: 'top', overflow: 'linebreak' };
  function cellule(v, extra) {
    var c = { content: texte(valeur(v) == null ? '' : valeur(v)), styles: Object.assign({}, extra || {}) };
    if (aValider(v)) { c.styles.fillColor = A_VALIDER; c.styles.textColor = TEXTE; c.styles.fontStyle = 'normal'; }
    return c;
  }
  // Ligne : tableau de cellules, avec .k = 2 (temps fort), 3 (secondaire), 'jour' (séparateur)
  function tableau(P, tete, lignes, o) {
    o = o || {};
    // Sans en-tête, le nombre de colonnes vient des lignes (pas d'une ligne « jour » fusionnée) ; en-tête vide, jamais affiché
    var n = tete ? tete.length : Math.max.apply(null, [2].concat(lignes.filter(function (r) { return !r.jour; }).map(function (r) { return r.length; })));
    var corps = lignes.map(function (r) {
      if (r.jour) return [{ content: texte(r.jour), colSpan: n, styles: { fillColor: TH, fontStyle: 'bold', textColor: MARINE, fontSize: 8.5 } }];
      var s = r.k === 2 ? { fillColor: MARINE, textColor: [255, 255, 255], fontStyle: 'bold' } : r.k === 3 ? { textColor: GRIS } : r.k === 'fort' ? { fillColor: VOILE, fontStyle: 'bold' } : {};
      return r.map(function (v, i) {
        var c = cellule(v, s);
        if (i === 0 && o.cle && r.k !== 2) { c.styles.fontStyle = 'bold'; if (!aValider(v) && !s.fillColor) c.styles.fillColor = TH; }
        return c;
      });
    });
    P.doc.autoTable({
      startY: P.y, head: [tete ? tete.map(function (h) { return texte(h); }) : new Array(n).fill('')], body: corps, theme: 'grid',
      margin: { left: P.M, right: P.M, top: 16, bottom: 18 }, styles: Object.assign({}, STYLE, o.taille ? { fontSize: o.taille } : {}),
      headStyles: { fillColor: MARINE, textColor: [255, 255, 255], fontStyle: 'bold', lineColor: MARINE },
      columnStyles: o.colonnes || {}, showHead: tete ? 'everyPage' : 'never', rowPageBreak: 'avoid'
    });
    P.y = P.doc.lastAutoTable.finalY + 5;
  }
  function pied(P, gauche) {
    var d = P.doc, n = d.getNumberOfPages(), quand = new Date().toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }).replace(' ', ' à ');
    for (var i = 1; i <= n; i++) {
      d.setPage(i);
      d.setDrawColor.apply(d, TRAIT); d.setLineWidth(0.2); d.line(P.M, P.H - 12, P.W - P.M, P.H - 12);
      d.setFont('Inter', 'normal'); d.setFontSize(7.5); d.setTextColor.apply(d, DOUX);
      d.text(texte(gauche || ORGA), P.M, P.H - 8);
      d.text(texte('FLORE Festival 2027 · édité le ' + quand + ' · page ' + i + ' sur ' + n), P.W - P.M, P.H - 8, { align: 'right' });
    }
  }
  function finir(P, nom, pied0) {
    pied(P, pied0);
    var blob = new Blob([P.doc.output('blob')], { type: 'application/pdf' });
    FLORE_ART_PDF.dernier = { nom: nom, pages: P.doc.getNumberOfPages(), taille: blob.size };
    // Aperçu dans la page (visionneuse du QG) ; le bouton « Télécharger » de la visionneuse reste là si besoin
    if (window.FLORE_UI && FLORE_UI.visionneuse && !FLORE_ART_PDF.sansApercu) {
      var u = URL.createObjectURL(blob);
      FLORE_UI.visionneuse.ouvrir({ titre: nom, elements: [{ titre: nom.replace(/\.pdf$/, '').replace(/-/g, ' '), sous: FLORE_ART_PDF.dernier.pages + ' page' + (FLORE_ART_PDF.dernier.pages > 1 ? 's' : ''),
        format: 'application/pdf', nom: nom, url: async function () { return u; } }] });
      setTimeout(function () { try { URL.revokeObjectURL(u); } catch (e) { /* rien */ } }, 30 * 60000);
      FLORE_ART_PDF.dernier.apercu = true;
    } else telecharger(blob, nom);
    return FLORE_ART_PDF.dernier;
  }
  function dtNom(R) {
    var x = ((R && R.TECH_CONTACTS) || []).map(function (k) { return ((k && k.c) || []).map(valeur); }).find(function (c) { return /direction technique/i.test(c[0] || '') && c[1]; });
    return x ? String(x[1]).trim().split(/\s+/)[0] : '';
  }
  function aCaler(R) { var n = dtNom(R); return 'à caler avec ' + (n || 'la direction technique'); }
  function aConfirmer(R) { return aCaler(R).replace(/^à caler/, 'à confirmer'); }
  // Balance au jour décidé sans heure arrêtée : le samedi, avant l'ouverture au public (décision du 21/12/2026)
  function sansHeure(l) { return !!l && !hhmm(l.balance_debut) && l.balance_jour === 'samedi'; }

  // ================================================================== Feuille de route d'un artiste (aucun montant)
  function pagesFeuille(P, l, B, R) {
    var g = B.log[l.id] || {}, a = B.art[l.id] || {};
    entete(P, 'FEUILLE DE ROUTE', { lib: 'Artiste :', nom: l.nom, note: confirme(l.statut) ? '' : '(' + (STATUTS[l.statut] || l.statut) + ', document de travail)' });
    // Horaires, jour par jour
    section(P, 'Horaires');
    var lignes = [], jour = null;
    programme(l, B).forEach(function (e) {
      if (e.d !== jour) { jour = e.d; var j = []; j.jour = jourLong(e.d); lignes.push(j); }
      var r = [e.h ? hm(e.h) : ['À caler', 1], e.q]; if (e.k) r.k = e.k; if (e.rep) r.k = 3; lignes.push(r);
    });
    tableau(P, null, lignes, { colonnes: { 0: { cellWidth: 20, fontStyle: 'bold' } } });
    paragraphe(P, 'Horaires provisoires : ils vous seront confirmés avant le festival. Balance et line check : notre direction technique vous donnera l\'horaire.');
    // Lieu et accès
    section(P, 'Lieu et accès');
    tableau(P, null, [['Adresse', LIEU], ['Scène', scene(l, B)], ['Point d\'arrivée', g.arrivee_lieu || ['À confirmer', 1]], ['Loge', g.loge ? g.loge + ' (attribuée sur place)' : ['À confirmer', 1]]],
      { cle: true, colonnes: { 0: { cellWidth: 40 } } });
    // Transport et hébergement
    section(P, 'Transport et hébergement');
    var tr = function (p) {
      var x = [g[p + '_date'] ? jourCourt(g[p + '_date']) : '', hm(g[p + '_heure']), g[p + '_moyen'] || '', g[p + '_lieu'] || ''].filter(Boolean).join(' · ');
      return x || ['À caler', 1];
    };
    tableau(P, null, [['Arrivée', tr('arrivee')], ['Départ', tr('depart')], ['Hébergement', g.hebergement || ['À confirmer', 1]]], { cle: true, colonnes: { 0: { cellWidth: 40 } } });
    // Repas et catering
    section(P, 'Repas et catering');
    var rep = [['Repas', g.repas || ['À confirmer', 1]]];
    if (g.regimes) rep.push(['Régimes', g.regimes]);
    rep.push(['Allergies', g.allergies ? [g.allergies, 1] : 'Aucune signalée']);
    rep.push(['Règle du site', 'Aucun aliment ni boisson extérieurs, loges comprises']);
    tableau(P, null, rep, { cle: true, colonnes: { 0: { cellWidth: 40 } } });
    // Accompagnants et zones (gardés sur une même page)
    place(P, 36);
    section(P, 'Accompagnants et zones d\'accès');
    var acc = accompagnants(g), annonces = Math.max(Number(g.accompagnants) || 0, acc.length);
    if (acc.length) tableau(P, ['Nom', 'Rôle', 'Zone d\'accès'], acc.map(function (p) { return [p.nom, p.role || '', ZONES[p.zone] || 'Loges']; }), { colonnes: { 2: { cellWidth: 34 } } });
    paragraphe(P, !annonces ? 'Aucun accompagnant annoncé.' : annonces + (annonces > 1 ? ' accompagnants annoncés, ' : ' accompagnant annoncé, ') + acc.length + (acc.length > 1 ? ' nommés.' : ' nommé.') +
      (annonces > acc.length ? ' Merci de nous transmettre les noms manquants pour les accréditations.' : ''));
    // Contacts
    section(P, 'Contacts');
    var C = contactsFlore(R, B).map(function (r) { var x = r.slice(); x[0] = 'FLORE · ' + x[0].replace(/^FLORE\s*·?\s*/i, ''); return x; }).concat(contactsArtiste(l, R, B));
    tableau(P, ['Rôle', 'Nom', 'Téléphone', 'E-mail'], C, { colonnes: { 0: { cellWidth: 46 }, 2: { cellWidth: 34 } } });
    // Besoins techniques (résumé)
    section(P, 'Besoins techniques');
    var bt = lignesRider(l, B).filter(function (r) { return /formule|formation|retours|micros|backline|mat[ée]riel|bandes|planning|besoins|patch/i.test(r[0]); }).slice(0, 6).map(function (r) { return [r[0], r[1]]; });
    var e = !bt.length ? entreeTech(l, R) : null;
    if (e) [['Formation', e.form], ['Retours', e.ret], ['Micros', e.mic], ['Backline', e.back], ['Playback', e.pb]].forEach(function (x) { if (valeur(x[1])) bt.push(x); });
    if (g.besoins_tech) bt.push(['Besoins plateau', g.besoins_tech]);
    if (!bt.length) bt.push(['Rider', ['Pas encore reçu', 1]]);
    tableau(P, null, bt, { cle: true, colonnes: { 0: { cellWidth: 40 } } });
    if (g.notes) { section(P, 'Notes'); paragraphe(P, g.notes, { couleur: TEXTE, taille: 9 }); }
  }
  async function feuilleDeRoute(id) {
    var res = await preparer(), B = await lireBase(), R = await lireRider().catch(function () { return null; });
    var l = B.liste.find(function (x) { return x.id === id || x.slug === id; });
    if (!l) throw new Error('Artiste introuvable avec vos accès.');
    var P = nouveau(res);
    pagesFeuille(P, l, B, R);
    return finir(P, 'FLORE-2027-Feuille-de-route-' + l.slug + '.pdf');
  }

  // ================================================================== Fiche technique d'un artiste (aucun montant)
  async function ficheTechnique(id) {
    var res = await preparer(), B = await lireBase(), R = await lireRider().catch(function () { return null; });
    var l = B.liste.find(function (x) { return x.id === id || x.slug === id; });
    if (!l) throw new Error('Artiste introuvable avec vos accès.');
    var P = nouveau(res), g = B.log[l.id] || {};
    entete(P, 'FICHE TECHNIQUE', { lib: 'Artiste :', nom: l.nom, note: confirme(l.statut) ? '' : '(' + (STATUTS[l.statut] || l.statut) + ')' });
    section(P, 'Accueil technique FLORE');
    var bal = sansHeure(l) ? ['Samedi 17 avril, le matin avant l\'ouverture au public à ' + hm(OUVERTURE) + ' ; créneau ' + aConfirmer(R), 1] : hhmm(l.balance_debut) ? ['Hypothèse de travail : ' + (l.balance_jour === 'vendredi' ? 'vendredi 16 avril' : 'samedi 17 avril') + ', ' + hm(l.balance_debut) + (hhmm(l.balance_fin) ? ' à ' + hm(l.balance_fin) : '') + (l.balance_jour === 'line_check' ? ' (line check)' : '') + ', ' + aCaler(R), 1] : ['À caler, ' + aCaler(R), 1];
    tableau(P, null, [['Scène', scene(l, B)],
      ['Passage', hhmm(l.passage_debut) ? 'Samedi 17 avril, ' + hm(l.passage_debut) + (hhmm(l.passage_fin) ? ' à ' + hm(l.passage_fin) : '') + (l.passage_duree ? ' · ' + l.passage_duree : '') : ['À définir', 1]],
      ['Balance', bal], ['Line check', hhmm(l.line_check) ? ['Hypothèse de travail : samedi 17 avril, ' + hm(l.line_check) + ', ' + aCaler(R), 1] : 'Aucun']], { cle: true, colonnes: { 0: { cellWidth: 40 } } });
    var e = entreeTech(l, R);
    if (e) {
      section(P, 'Synthèse plateau (direction technique)');
      tableau(P, null, [['Formation', e.form], ['Entrées', e.ins], ['Retours', e.ret], ['Micros', e.mic], ['Backline et claviers', e.back], ['Playback', e.pb], ['Fiche technique', e.ft]]
        .filter(function (x) { return valeur(x[1]); }), { cle: true, colonnes: { 0: { cellWidth: 40 } } });
    }
    section(P, 'Rider de l\'artiste');
    var rl = lignesRider(l, B).filter(function (r) { return !/^sc[eè]ne$/i.test(r[0]); });
    if (rl.length) tableau(P, null, rl.map(function (r) { return [r[0], r[1]]; }), { cle: true, colonnes: { 0: { cellWidth: 40 } } });
    else paragraphe(P, B.lit.art ? 'Pas encore reçu.' : 'Le rider détaillé se lit dans la fiche de l\'artiste (rubrique Artistes).');
    var docs = B.docs[l.id] || [];
    if (docs.length) {
      section(P, 'Riders reçus en PDF');
      tableau(P, ['Document', 'Date'], docs.map(function (d) { return [d.titre, d.date_doc ? new Date(d.date_doc + 'T12:00:00').toLocaleDateString('fr-FR') : '']; }), { colonnes: { 1: { cellWidth: 30 } } });
    }
    if (g.besoins_tech) { section(P, 'Besoins plateau'); paragraphe(P, g.besoins_tech, { couleur: TEXTE, taille: 9 }); }
    var C = contactsTech(R, B).filter(function (r) { return (r.artiste && r.artiste.id === l.id) || (r.flore && /techni|r[ée]gie|son/i.test(r.c[0])); })
      .map(function (r) { return [r.c[0], r.c[1] || '', r.c[2] || '', r.c[3] || '']; });
    if (B.log[l.id]) contactsArtiste(l, null, B).forEach(function (x) { if (!C.some(function (y) { return norm(y[1]) === norm(x[1]); })) C.push(x); });
    if (C.length) { section(P, 'Contacts'); tableau(P, ['Rôle', 'Nom', 'Téléphone', 'E-mail'], C, { colonnes: { 0: { cellWidth: 46 }, 2: { cellWidth: 34 } } }); }
    return finir(P, 'FLORE-2027-Fiche-technique-' + l.slug + '.pdf');
  }

  // ================================================================== Synthèse globale (line-up)
  function deroule(B) {
    var E = [];
    B.liste.forEach(function (l) {
      var g = B.log[l.id] || {}, a = B.art[l.id] || {}, nom = l.nom + marque(l.statut);
      var lieu = function (p) { return [g[p + '_moyen'], g[p + '_lieu']].filter(Boolean).join(', ') + (g[p + '_date'] ? '' : ' (jour à confirmer)'); };
      if (hhmm(g.arrivee_heure)) E.push({ d: g.arrivee_date || JOUR_J, h: hhmm(g.arrivee_heure), q: 'Arrivée', a: nom, i: lieu('arrivee') });
      else if (a.arr) E.push({ d: JOUR_J, h: a.arr, q: 'Arrivée', a: nom, i: 'sur site' });
      if (a.inst) E.push({ d: JOUR_J, h: a.inst, q: 'Installation (hypothèse)', a: nom, i: '' });
      if (hhmm(l.balance_debut)) E.push({ d: JOURS[l.balance_jour] || JOUR_J, h: hhmm(l.balance_debut), q: (l.balance_jour === 'line_check' ? 'Line check' : 'Balance') + ' (hypothèse)', a: nom, i: (hhmm(l.balance_fin) ? 'jusqu\'à ' + hm(l.balance_fin) + ', ' : '') + 'à caler' });
      else if (sansHeure(l)) E.push({ d: JOUR_J, h: OUVERTURE, q: 'Balance, avant l\'ouverture', a: nom, i: 'le matin, créneau à confirmer' });
      if (hhmm(l.line_check)) E.push({ d: JOUR_J, h: hhmm(l.line_check), q: 'Line check (hypothèse)', a: nom, i: 'pendant le changement de plateau, à caler' });
      if (hhmm(l.passage_debut)) E.push({ d: JOUR_J, h: hhmm(l.passage_debut), q: 'Passage', a: nom, i: (hhmm(l.passage_fin) ? 'jusqu\'à ' + hm(l.passage_fin) : '') + (l.passage_duree ? ' · ' + l.passage_duree : ''), k: 'fort' });
      if (hhmm(g.depart_heure)) E.push({ d: g.depart_date || JOUR_J, h: hhmm(g.depart_heure), q: 'Départ', a: nom, i: lieu('depart') });
    });
    E.push({ d: JOUR_J, h: OUVERTURE, q: 'Ouverture des portes au public', a: '', i: '', k: 3 });
    E.push({ d: JOUR_J, h: FERMETURE, q: 'Fin du festival', a: '', i: '', k: 3 });
    var G = [];
    E.forEach(function (e) {
      var x = e.a && G.find(function (y) { return y.a && y.d === e.d && y.h === e.h && y.q === e.q && y.i === e.i; });
      if (x) x.a += ' & ' + e.a; else G.push(e);
    });
    return G.sort(function (x, y) { return x.d < y.d ? -1 : x.d > y.d ? 1 : x.h < y.h ? -1 : x.h > y.h ? 1 : 0; });
  }
  /** opts : { retards: { id: [libellés] }, budget: true pour ajouter le récapitulatif des coûts (droit artistes_contrats) } */
  async function synthese(opts) {
    opts = opts || {};
    var budget = !!opts.budget && peut('artistes_contrats', 'lecture');
    var res = await preparer(), B = await lireBase(), R = await lireRider().catch(function () { return null; });
    var couts = null;
    if (budget) {
      var rc = await api.client.from('artistes_couts').select('artiste_id,categorie,montant_ht,compte').eq('compte', true);
      if (rc.error) throw rc.error;
      couts = rc.data || [];
    }
    var L = trierParPassage(B.liste), conf = L.filter(function (l) { return confirme(l.statut); });
    var P = nouveau(res);
    entete(P, 'SYNTHÈSE ARTISTES', { lib: 'Line-up 2027 :', nom: L.length + (L.length > 1 ? ' artistes' : ' artiste'),
      note: (L.length - conf.length ? '(dont ' + (L.length - conf.length) + ' en option ou pressentis)' : '') + (budget ? ' · document interne' : '') });
    section(P, 'Déroulé de la journée');
    var lignes = [], jour = null;
    deroule(B).forEach(function (e) {
      if (e.d !== jour) { jour = e.d; var j = []; j.jour = jourLong(e.d); lignes.push(j); }
      var r = [hm(e.h), e.q, e.a, e.i]; if (e.k) r.k = e.k; lignes.push(r);
    });
    tableau(P, ['Heure', 'Moment', 'Artiste', 'Détail'], lignes, { colonnes: { 0: { cellWidth: 16, fontStyle: 'bold' }, 1: { cellWidth: 36 }, 2: { cellWidth: 50 } } });
    paragraphe(P, 'Balances, line checks et installations : hypothèses de travail, ' + aCaler(R) + ' ; aucun de ces horaires n\'est arrêté. Les artistes en option ou pressentis sont marqués comme tels. Les artistes annulés ne figurent pas dans ce document.');
    place(P, 70);
    section(P, 'Tous les artistes');
    var retards = opts.retards || {};
    tableau(P, ['Artiste', 'Horaires', 'Arrivée', 'Départ', 'Hébergement', 'Transport', 'Accomp.', 'En retard'], L.map(function (l) {
      var g = B.log[l.id] || {}, acc = accompagnants(g), n = Math.max(Number(g.accompagnants) || 0, acc.length);
      var quand = function (p) { return [g[p + '_date'] ? jourCourt(g[p + '_date']) : '', hm(g[p + '_heure'])].filter(Boolean).join(' ') || ['À caler', 1]; };
      var hor = [hhmm(l.passage_debut) ? 'Passage ' + hm(l.passage_debut) + (hhmm(l.passage_fin) ? ' à ' + hm(l.passage_fin) : '') : 'Passage à définir',
        hhmm(l.balance_debut) ? (l.balance_jour === 'line_check' ? 'Line check ' : 'Balance ') + (l.balance_jour === 'vendredi' ? 'ven. ' : 'sam. ') + hm(l.balance_debut) + ' (hypothèse)' : sansHeure(l) ? 'Balance sam. matin, avant ' + hm(OUVERTURE) + ' (à confirmer)' : '',
        hhmm(l.line_check) ? 'Line check ' + hm(l.line_check) + ' (hypothèse)' : ''].filter(Boolean).join('\n');
      var trans = [g.arrivee_moyen ? 'Aller : ' + g.arrivee_moyen + (g.arrivee_lieu ? ', ' + g.arrivee_lieu : '') : '', g.depart_moyen ? 'Retour : ' + g.depart_moyen + (g.depart_lieu ? ', ' + g.depart_lieu : '') : ''].filter(Boolean).join('\n');
      var rt = retards[l.id] || [];
      return [l.nom + '\n' + (STATUTS[l.statut] || l.statut), hor, quand('arrivee'), quand('depart'), g.hebergement || ['À confirmer', 1], trans || ['À caler', 1],
        n ? acc.length + ' nommé' + (acc.length > 1 ? 's' : '') + ' sur ' + n + (acc.length ? '\n' + acc.map(function (p) { return p.nom + (p.role ? ' (' + p.role + ')' : ''); }).join('\n') : '') : 'Aucun',
        rt.length ? [rt.join('\n'), 1] : 'Aucun'];
    }), { taille: 7.4, colonnes: { 0: { cellWidth: 22, fontStyle: 'bold' }, 1: { cellWidth: 26 }, 2: { cellWidth: 15 }, 3: { cellWidth: 15 }, 4: { cellWidth: 40 }, 5: { cellWidth: 26 }, 6: { cellWidth: 22 } } });
    if (budget) {
      P.doc.addPage('a4', 'p'); P.y = 16;
      section(P, 'Budget des artistes (interne, ne pas transmettre)');
      var fmt = function (n) { return new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(n) + ' €'; };
      var total = 0, ouvertes = 0, tot = {};
      var lb = L.map(function (l) {
        var C = couts.filter(function (c) { return c.artiste_id === l.id; }), s = 0, o = 0;
        var r = [l.nom + marque(l.statut)].concat(CAT_COUT.map(function (k) {
          var x = C.filter(function (c) { return (c.categorie === k[0]) || (k[0] === 'autre' && CAT_COUT.every(function (z) { return z[0] !== c.categorie; })); });
          if (!x.length) return '';
          var v = x.reduce(function (t, c) { if (c.montant_ht === null) { o++; return t; } return t + Number(c.montant_ht); }, 0);
          s += v; tot[k[0]] = (tot[k[0]] || 0) + v;
          return x.some(function (c) { return c.montant_ht === null; }) ? [fmt(v) + '\nà chiffrer', 1] : fmt(v);
        }));
        total += s; ouvertes += o;
        r.push(o ? [fmt(s), 1] : fmt(s));
        return r;
      });
      var t = ['Total HT'].concat(CAT_COUT.map(function (k) { return tot[k[0]] ? fmt(tot[k[0]]) : ''; })).concat([fmt(total)]); t.k = 2;
      lb.push(t);
      var communs = couts.filter(function (c) { return !c.artiste_id && c.montant_ht !== null; }).reduce(function (s, c) { return s + Number(c.montant_ht); }, 0);
      tableau(P, ['Artiste'].concat(CAT_COUT.map(function (k) { return k[1]; })).concat(['Total HT']), lb,
        { taille: 7.6, colonnes: { 0: { cellWidth: 34, fontStyle: 'bold' }, 8: { fontStyle: 'bold' } } });
      paragraphe(P, 'Lignes comptées dans le budget des artistes (artistes_couts), montants HT.' + (ouvertes ? ' ' + ouvertes + (ouvertes > 1 ? ' lignes restent' : ' ligne reste') + ' à chiffrer (surlignées).' : '') +
        (communs ? ' Frais communs non rattachés à un artiste : ' + fmt(communs) + ' HT, hors de ce tableau.' : ''));
    }
    conf.forEach(function (l) { P.doc.addPage('a4', 'p'); pagesFeuille(P, l, B, R); });
    return finir(P, 'FLORE-2027-Synthese-artistes' + (budget ? '-avec-budget' : '') + '.pdf', budget ? ORGA + ' · document interne' : ORGA);
  }

  // ================================================================== Rider technique global
  // Refait le 20/12/2026 (Morgan : « un rider technique global professionnel », « un onglet par artiste »).
  // 1. Fiche du festival : lue dans le plan d'implantation (outils_docs « implantcad », source unique de l'implantation)
  //    et dans le document de la direction technique (TECH_INFO, TECH_CONTACTS, TECH_RULES, TECH_GEAR).
  // 2. Un plateau par artiste confirmé (les duos qui partagent un plateau n'en font qu'un) : document de la direction
  //    technique, clé RIDERS { id: { slugs, version, contact, formation, patch, sorties, backline, regie, lumiere, video,
  //    plateau, planning, trancher, points, manque, consigne, etat, ... } }, écrit par la direction technique.
  // 3. Horaires : passages lus dans le line-up ; balances et line checks en hypothèses de travail.
  var ETATS_RIDER = { a_recevoir: 'À recevoir', partiel: 'Reçu en partie', a_valider: 'Reçu, à valider', valide: 'Validé' };
  var COLS = { patch: ['N°', 'Source', 'Micro / DI', 'Pied', 'Remarque'], sorties: ['Mix', 'Destination', 'Type', 'Contenu'], backline: ['Élément', 'Qté', 'Fourni par', 'Remarque'],
    energie: ['Emplacement', 'Alimentation', 'Usage'] };
  // Les rubriques d'une fiche technique, dans l'ordre des fiches françaises (21/12/2026). « cle » : sans elle, la fiche est incomplète.
  var SECTIONS = [
    ['equipe', 'Équipe en tournée', 'kv'], ['formation', 'Formation', 'kv', 1], ['patch', 'Patch list (entrées)', 'patch', 1], ['sorties', 'Retours', 'sorties', 1],
    ['backline', 'Backline et matériel demandé', 'backline', 1], ['implantation', 'Plan de scène', 'texte', 1], ['regie', 'Régie et diffusion', 'kv'],
    ['lumiere', 'Lumière', 'kv'], ['video', 'Vidéo', 'kv'], ['energie', 'Énergie au plateau', 'energie'], ['loges', 'Loges et accueil', 'kv'],
    ['plateau', 'Plateau et sécurité', 'kv'], ['planning', 'Planning plateau (durées demandées)', 'kv'], ['echeances', 'Échéances', 'kv']
  ];
  /** Chaque rubrique d'un plateau : son contenu, ou « manque » (rubrique clé vide), ou « sans objet », ou « non précisé ». */
  function sectionsPlateau(r) {
    r = r || {}; var sans = r.sans || {};
    if (r.sansBackline && !sans.backline) sans = Object.assign({ backline: 'Aucun backline.' }, sans);
    return SECTIONS.map(function (x) {
      var k = x[0], cols = COLS[x[2]] || null, L = x[2] === 'texte' ? (r[k] ? [r[k]] : []) : lignes(r[k], cols ? cols.length : 2);
      return { k: k, titre: x[1], type: x[2], cols: cols, lignes: L, cle: !!x[3], sans: sans[k] || '', etat: L.length ? 'ok' : sans[k] ? 'sans' : x[3] ? 'manque' : 'np',
        titreN: k === 'patch' && (r.entrees || L.length) ? 'Patch list · ' + (r.entrees || L.length) + ' entrées' : x[1] };
    });
  }
  var RUBRIQUES_PLAN = [
    ['scene', 'Scène et plateau'], ['structure', 'Structure et accroches'], ['energie', 'Énergie'], ['diffusion', 'Diffusion façade'],
    ['retours', 'Retours'], ['foh', 'Régie façade (FOH)'], ['lumiere', 'Lumière'], ['video', 'Vidéo'], ['loges', 'Loges et accueil des artistes'], ['securite', 'Sécurité et circulation']
  ];
  // Classement des objets du plan : la première règle qui répond l'emporte (le texte vient du plan, jamais d'ici)
  var REGLES_PLAN = [
    ['diffusion', function (o, t) { return /^son\s*\(/i.test(t); }],
    ['lumiere', function (o, t) { return /^lumi[eè]re\s*\(/i.test(t); }],
    ['foh', function (o, t) { return o.sym === 'foh' || /FOH|multipaire|praticable r[ée]gie|r[ée]gie (son|lumi)/i.test(t); }],
    ['video', function (o, t) { return /vid[ée]o|[ée]cran LED|mur d.[ée]crans/i.test(t); }],
    ['energie', function (o, t) { return o.layer === 'elecB' || /^(armoire|bloc|prise16)$/.test(o.sym || '') || /kVA|coffret|descente|arriv[ée]e sc[eè]ne/i.test(t); }],
    ['retours', function (o) { return o.sym === 'retour'; }],
    ['diffusion', function (o, t) { return /^(enceinte|sub)$/.test(o.sym || '') || /line array|front fill|grappe|LA-RAK|\bA15\b|SB28/i.test(t); }],
    ['retours', function (o, t) { return /retour|in-?ear|PSM/i.test(t); }],
    ['lumiere', function (o, t) { return /^(lyre|projo)$/.test(o.sym || '') || /MAC |BMFL|Quasar|brouillard|guirlande|GrandMA|DMX|Luminex/i.test(t); }],
    ['structure', function (o, t) { return o.sym === 'accroche' || /\btours?\b|\bpont\b|accroche|palan|structure|truss/i.test(t); }],
    ['scene', function (o, t) { return /^(praticable|escalier|rampeCharge)$/.test(o.sym || '') || /^sc[eè]ne\b|praticable|escalier|pendrillon|coulisse|rampe de chargement|flycase|backline/i.test(t); }],
    ['securite', function (o, t) { return /vauban|fosse|issue|\bRIA\b|PMR|barri[eè]re/i.test(t); }],
    ['loges', function (o, t) { return /loge|green room|catering|maquillage|vestiaire|canap|frigo/i.test(t); }]
  ];
  async function degz(b64) {
    var bin = atob(b64), u = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return JSON.parse(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
  }
  var planCache = null;
  /** Le plan de travail le plus récent (ni sauvegarde ni proposition), classé par rubrique technique. Rubrique Plan seulement. */
  async function lirePlan() {
    if (!peut('plan', 'lecture') || typeof DecompressionStream === 'undefined') return null;
    if (planCache && Date.now() - planCache.t < 120000) return planCache.d;
    var c = api.client;
    var r = await c.from('outils_docs').select('doc_id,maj_le,nom:donnees->>name').eq('outil', 'implantcad').eq('chemin', 'projects').order('maj_le', { ascending: false }).limit(12);
    var liste = r.data || [];
    var p = liste.filter(function (x) { return !/sauvegarde|copie|proposition|backup|essai/i.test(x.nom || ''); })[0] || liste[0];
    if (!p) return null;
    var q = await c.from('outils_docs').select('donnees').eq('outil', 'implantcad').eq('chemin', 'projects').eq('doc_id', p.doc_id).limit(1);
    var dn = q.data && q.data[0] && q.data[0].donnees; if (!dn) return null;
    var plan = dn.dataz ? await degz(dn.dataz) : (typeof dn.data === 'string' ? JSON.parse(dn.data) : dn.data);
    var d = { nom: dn.name || '', rev: dn.rev || '', maj: p.maj_le, R: classerPlan((plan && plan.objects) || []) };
    planCache = { t: Date.now(), d: d };
    return d;
  }
  function boite(o) {
    if (o.type === 'rect' || o.type === 'text') return { x: Number(o.x) || 0, y: Number(o.y) || 0, w: Number(o.w) || 0, h: Number(o.h) || 0 };
    if (o.pts && o.pts.length) { var xs = o.pts.map(function (p) { return p[0]; }), ys = o.pts.map(function (p) { return p[1]; }); var x0 = Math.min.apply(null, xs), y0 = Math.min.apply(null, ys); return { x: x0, y: y0, w: Math.max.apply(null, xs) - x0, h: Math.max.apply(null, ys) - y0 }; }
    return { x: Number(o.x) || 0, y: Number(o.y) || 0, w: 0, h: 0 };
  }
  function classerPlan(objets) {
    // Zone du plateau : les cadres de mise en page « Scène », « Régie FOH… » et « Loges… » du plan
    var Z = objets.filter(function (o) { return o && o.layer === 'miseenpage' && o.type === 'rect' && /^sc[eè]ne$|r[ée]gie FOH|^loges/i.test(String(o.label || o.text || '').trim()); }).map(boite);
    if (!Z.length) return null;
    var dedans = function (x, y) { return Z.some(function (b) { return x >= b.x - 0.5 && x <= b.x + b.w + 0.5 && y >= b.y - 0.5 && y <= b.y + b.h + 0.5; }); };
    var R = {}; RUBRIQUES_PLAN.forEach(function (k) { R[k[0]] = { notes: [], items: [], cles: {} }; });
    var classe = function (o, t) { for (var i = 0; i < REGLES_PLAN.length; i++) if (REGLES_PLAN[i][1](o, t)) return REGLES_PLAN[i][0]; return null; };
    var notes = [];
    objets.forEach(function (o) {
      if (!o || !o.layer || /^(cotes|guides|reperes|regles|miseenpage|stands|eauax)$/.test(o.layer)) return;
      var t = String(o.label || o.text || '').replace(/\s*\u2014\s*/g, ', ').replace(/\s+/g, ' ').trim(); if (!t) return;
      var b = boite(o), cx = b.x + b.w / 2, cy = b.y + b.h / 2;
      if (!dedans(cx, cy)) return;
      if (o.type === 'line' && (/→/.test(t) || ((o.layer === 'technique' || o.layer === 'elecB') && !/multipaire/i.test(t)))) return;
      if (o.layer === 'notes' && o.type === 'text') { notes.push({ x: b.x, y: b.y, t: t }); return; }
      var k = classe(o, t); if (!k) return;
      var g = R[k];
      if (g.cles[t] == null) { g.cles[t] = g.items.length; g.items.push([1, t]); } else g.items[g.cles[t]][0]++;
    });
    // Notes du plan : chaque ligne est classée ; une ligne sans mot-clé suit la ligne du dessus (même bloc)
    notes.sort(function (a, b) { return Math.abs(a.x - b.x) > 0.3 ? a.x - b.x : a.y - b.y; });
    var prec = null;
    notes.forEach(function (n) {
      var k = classe({ layer: 'notes' }, n.t);
      if (!k && prec && Math.abs(prec.x - n.x) <= 0.3 && n.y - prec.y <= 1.0) k = prec.k;
      n.k = k; prec = n;
      if (k && R[k].notes.indexOf(n.t) < 0) R[k].notes.push(n.t);
    });
    Object.keys(R).forEach(function (k) { delete R[k].cles; });
    return R;
  }

  /** Le plateau (entrée RIDERS) d'un artiste, par son slug. */
  function riderDe(R, slug) {
    var X = (R && R.RIDERS) || {};
    var k = Object.keys(X).find(function (id) { return (X[id].slugs || [id]).indexOf(slug) >= 0; });
    return k ? { id: k, r: X[k] } : null;
  }
  function lignes(L, n) {
    return (Array.isArray(L) ? L : []).filter(function (r) { return Array.isArray(r) && r.some(function (v, i) { return i < n && valeur(v); }); })
      .map(function (r) { var x = r.slice(0, n); while (x.length < n) x.push(''); if (r[n] === 1) x.aConfirmer = true; return x; });
  }
  /** Ce qui manque encore pour un plateau : calculé depuis les rubriques vides, plus la liste de la direction technique. */
  function manquesPlateau(p) {
    var r = p.r || {}, M = [], dt = (r.manque || []).filter(Boolean);
    // La liste de la direction technique d'abord ; une rubrique déjà citée n'est pas répétée
    var debut = function (x) { return norm(x).split(/[(:]/)[0].trim(); };
    var deja = function (x) { var d = debut(x); return dt.some(function (y) { var e = debut(y); return e.indexOf(d) === 0 || d.indexOf(e) === 0; }); };
    dt.forEach(function (x) { if (M.indexOf(x) < 0) M.push(x); });
    var LIB = { formation: 'Formation (qui joue quoi)', patch: 'Patch list (entrées)', sorties: 'Retours : nombre et type de mixes', backline: 'Backline : ce qui est fourni, ce qui est apporté', implantation: 'Plan de scène' };
    sectionsPlateau(r).forEach(function (s) { if (s.etat === 'manque' && !deja(LIB[s.k])) M.push(LIB[s.k]); });
    if (!p.docs.length && !r.ficheDans && !deja('Fiche technique')) M.push('Fiche technique en PDF');
    if (!(r.contact && (r.contact.mail || r.contact.tel))) M.push('Contact technique de l\'artiste');
    var n = sectionsPlateau(r).reduce(function (t, s) { return t + (s.type === 'texte' ? 0 : s.lignes.filter(function (x) { return x.aConfirmer; }).length); }, 0);
    if (n) M.push(n + (n > 1 ? ' lignes à confirmer (surlignées)' : ' ligne à confirmer (surlignée)'));
    return M;
  }
  function textePassage(l) {
    return hhmm(l.passage_debut) ? 'Samedi ' + hm(l.passage_debut) + (hhmm(l.passage_fin) ? ' à ' + hm(l.passage_fin) : '') + (l.passage_duree ? ' · ' + l.passage_duree : '') : 'À définir';
  }
  function texteBalance(l) {
    var b = hhmm(l.balance_debut) ? (l.balance_jour === 'vendredi' ? 'Ven. ' : 'Sam. ') + hm(l.balance_debut) + (hhmm(l.balance_fin) ? ' à ' + hm(l.balance_fin) : '') + (l.balance_jour === 'line_check' ? ' (line check)' : '') : sansHeure(l) ? 'Sam. matin, avant ' + hm(OUVERTURE).replace('h00', ' h') : '';
    if (hhmm(l.line_check)) b += (b ? ' ; ' : '') + 'line check ' + hm(l.line_check);
    return b;
  }

  /** Le modèle du rider : tout ce que l'écran et le PDF affichent, lu avec les droits de la personne connectée. */
  async function modeleRider() {
    var B = await lireBase(), R = await lireRider().catch(function () { return null; }), plan = await lirePlan().catch(function () { return null; });
    var M = { technique: !!R, ecriture: peut('technique', 'ecriture'), version: R ? R.TECH_VERSION || '' : '', lit: B.lit, dt: dtNom(R), aCaler: aCaler(R),
      plan: plan, planLisible: peut('plan', 'lecture') };
    // Plateaux : un par entrée RIDERS (duos réunis), sinon par passage commun
    var P = [];
    trierParPassage(B.liste).forEach(function (l) {
      var x = riderDe(R, l.slug), e = entreeTech(l, R);
      var p = P.find(function (y) { return x ? y.id === x.id : (y.l.passage_debut && y.l.passage_debut === l.passage_debut && y.l.passage_fin === l.passage_fin && !y.rider && (y.e === e || (!e && !y.e))); });
      if (p) p.membres.push(l);
      else P.push({ id: x ? x.id : l.slug, rider: !!x, r: x ? x.r : {}, l: l, e: e, membres: [l] });
    });
    P.forEach(function (p) {
      p.nom = (p.rider && p.r.nom) || p.membres.map(function (m) { return m.nom; }).join(' et ');
      p.slugs = p.membres.map(function (m) { return m.slug; });
      p.statut = p.membres.some(function (m) { return confirme(m.statut); }) ? 'confirme' : p.l.statut;
      p.passage = textePassage(p.l); p.balance = texteBalance(p.l); p.balanceSans = sansHeure(p.l); p.balanceTag = p.balanceSans ? aConfirmer(R) : 'hypothèse, ' + aCaler(R);
      p.docs = []; p.membres.forEach(function (m) { (B.docs[m.id] || []).forEach(function (d) { p.docs.push(d); }); });
      p.fiche = []; var vus = {};
      p.membres.forEach(function (m) { lignesRider(m, B).forEach(function (r) { var k = norm(r[0]); if (!vus[k]) { vus[k] = 1; p.fiche.push([r[0], r[1]]); } }); });
      p.besoins = p.membres.map(function (m) { return (B.log[m.id] || {}).besoins_tech; }).filter(Boolean).join(' ; ');
      p.etat = (p.r && ETATS_RIDER[p.r.etat]) ? p.r.etat : (p.docs.length || p.fiche.length ? 'partiel' : 'a_recevoir');
      p.contacts = contactsPlateau(p, R, B);
      p.manque = manquesPlateau(p);
      var noms = p.membres.map(function (m) { return norm(m.nom).split(' ')[0]; });
      var parle = function (txt) { var t = norm(txt); return noms.some(function (n) { return n && t.indexOf(n) >= 0; }); };
      p.ecarts = ((R && R.TECH_GEAR) || []).filter(function (g) { return parle(valeur((g.c || [])[2])) && (g.k || aValider((g.c || [])[4])); }).map(function (g) { return [valeur(g.c[0]), valeur(g.c[1]), valeur(g.c[3]), valeur(g.c[4])]; });
      p.actions = ((R && R.TECH_ACTIONS) || []).filter(function (a) { return parle(valeur((a.c || [])[1])); }).map(function (a) { return (a.c || []).map(valeur); });
    });
    M.plateaux = P;
    // Informations générales : la ligne « Public » est recalculée depuis le line-up
    var passages = P.filter(function (p) { return hhmm(p.l.passage_debut); }), nonConf = P.filter(function (p) { return !confirme(p.statut); }).length;
    var pub = 'Samedi ' + hm(OUVERTURE) + ' à ' + hm(FERMETURE) + (passages.length ? ' ; ' + passages.length + ' plateaux de ' + hm(passages[0].l.passage_debut) + ' à ' +
      hm(passages.reduce(function (m, p) { return hhmm(p.l.passage_fin) > m ? hhmm(p.l.passage_fin) : m; }, '00:00')) + (nonConf ? ', dont ' + nonConf + ' en option ou pressentis' : '') : '');
    M.info = R && R.TECH_INFO ? R.TECH_INFO.map(function (r) { return r[0] === 'Public' ? ['Public', pub] : r; }) : [['Lieu', LIEU], ['Public', pub]];
    M.contacts = contactsTech(R, B).filter(function (r) { return r.flore; }).map(function (r) { var x = r.c.slice(0, 4); while (x.length < 4) x.push(''); return x; });
    if (!M.contacts.some(function (x) { return x[3] === CONTACT_FLORE; })) M.contacts.unshift(['Organisation FLORE', '', '', CONTACT_FLORE]);
    M.regles = R && R.TECH_RULES ? R.TECH_RULES : [];
    M.planning = planning(P, B, R);
    M.textes = R && R.TECH_TEXTES ? R.TECH_TEXTES : {};
    M.materiel = R && R.TECH_GEAR ? R.TECH_GEAR.map(function (r) { var x = (r.c || []).slice(); if (r.k) x.k = r.k; return x; }) : null;
    M.actions = R && R.TECH_ACTIONS ? R.TECH_ACTIONS.map(function (r) { var x = (r.c || []).slice(); if (r.k && x.length) x[0] = [valeur(x[0]), 1]; return x; }) : null;
    // Vue d'ensemble, dans l'ordre de passage
    M.ensemble = P.map(function (p) {
      var r = p.r || {}, e = p.e || {};
      var nb = lignes(r.patch, 5).length, so = lignes(r.sorties, 4);
      return { id: p.id, c: [p.nom + marque(p.statut) + '\n' + p.passage, valeur(e.form) ? e.form : (lignes(r.formation, 2)[0] || [])[1] || ['À recevoir', 1],
        nb ? String(r.entrees || nb) : (valeur(e.ins) ? e.ins : ['À recevoir', 1]), so.length ? so.map(function (x) { return x[0] + ' : ' + x[2]; }).join('\n') : (valeur(e.ret) ? e.ret : ['À recevoir', 1]),
        lignes(r.backline, 4).length ? (function () { var bl = lignes(r.backline, 4), f = bl.filter(function (x) { return /festival/i.test(valeur(x[2])); }).length;
          return f + ' fourni' + (f > 1 ? 's' : '') + ' par le festival' + (bl.length - f ? '\n' + (bl.length - f) + ' apporté' + (bl.length - f > 1 ? 's' : '') + ' ou à préciser' : ''); })()
          : (r.sansBackline || (r.sans || {}).backline ? 'Aucun' : valeur(e.back) ? e.back : ['À recevoir', 1]),
        p.balance ? [p.balance + '\n(' + p.balanceTag + ')', 1] : ['À caler', 1], ETATS_RIDER[p.etat]] };
    });
    M.artistes = trierParPassage(B.liste).map(function (l) { return { id: l.id, slug: l.slug, nom: l.nom, statut: l.statut }; });
    M.global = R ? consolide(P.filter(function (p) { return confirme(p.statut); }), M, R) : null;
    return M;
  }
  /** Rider consolidé (21/12/2026) : patch commun, retours, backline mutualisé, balances, énergie, calculés depuis les fiches des plateaux. */
  function consolide(P, M, R) {
    var G = { plateaux: P.map(function (p) { return { id: p.id, nom: p.nom }; }) };
    // Patch commun : une ligne par numéro d'entrée, une colonne par plateau qui a un patch
    var avec = P.filter(function (p) { return lignes((p.r || {}).patch, 5).length; });
    var max = avec.reduce(function (m, p) { return Math.max(m, lignes(p.r.patch, 5).length); }, 0);
    G.patch = { cols: avec.map(function (p) { return p.nom; }), sans: P.filter(function (p) { return avec.indexOf(p) < 0; }).map(function (p) { return p.nom; }), lignes: [] };
    for (var i = 0; i < max; i++) {
      G.patch.lignes.push([String(i + 1)].concat(avec.map(function (p) {
        var x = lignes(p.r.patch, 5)[i]; if (!x) return '';
        var t = valeur(x[1]) + (valeur(x[2]) ? ' · ' + valeur(x[2]) : '');
        return x.aConfirmer ? [t, 1] : t;
      })));
    }
    G.patch.max = max;
    // Retours : mixes in-ear et wedges, plateau par plateau
    G.retours = P.map(function (p) {
      var S = lignes((p.r || {}).sorties, 4), ie = 0, we = 0, doute = false;
      S.forEach(function (x) { var t = norm(valeur(x[2]) + ' ' + valeur(x[1])); if (/in-?ear/.test(t)) ie++; if (/wedge/.test(t)) we++; if (x.aConfirmer) doute = true; });
      return { nom: p.nom, ie: ie, we: we, doute: doute, vide: !S.length };
    });
    // Backline mutualisé : ce que le festival fournit, besoin maximal sur un même plateau
    var B = {}, ordre = [], apporte = [];
    P.forEach(function (p) {
      lignes((p.r || {}).backline, 4).forEach(function (x) {
        var nom = valeur(x[0]), q = parseInt(valeur(x[1]), 10), par = norm(valeur(x[2]));
        if (!/festival/.test(par)) { apporte.push([nom, p.nom, valeur(x[3]) || '', x.aConfirmer ? 1 : 0]); return; }
        var k = norm(nom);
        if (!B[k]) { B[k] = { nom: nom, q: {}, rem: [], doute: false }; ordre.push(k); }
        B[k].q[p.id] = (B[k].q[p.id] || 0) + (isNaN(q) ? 1 : q);
        if (valeur(x[3])) B[k].rem.push(p.nom + ' : ' + valeur(x[3]));
        if (x.aConfirmer) B[k].doute = true;
      });
    });
    G.backline = ordre.map(function (k) {
      var b = B[k], vals = P.map(function (p) { return b.q[p.id] || 0; });
      return { nom: b.nom, q: vals, max: Math.max.apply(null, vals), total: vals.reduce(function (t, v) { return t + v; }, 0), rem: b.rem, doute: b.doute };
    });
    G.apporte = apporte;
    // Balances : durées demandées dans les fiches et créneaux de travail (hypothèses)
    G.balances = P.map(function (p) {
      var dem = lignes((p.r || {}).planning, 2).filter(function (x) { return /balance|install|line check|d[ée]chargement|changement/i.test(valeur(x[0])); })
        .map(function (x) { return valeur(x[0]) + ' : ' + valeur(x[1]); }).join('\n');
      return { id: p.id, nom: p.nom, passage: p.passage, demande: dem, creneau: p.balance, tag: p.balanceTag };
    });
    // Loges : la ligne « Loge » de chaque fiche (une loge par duo, décision du 21/12/2026), sinon « à préciser »
    G.loges = P.map(function (p) {
      var L = lignes((p.r || {}).loges, 2), l = L.find(function (x) { return /^loge/i.test(valeur(x[0])); });
      return { nom: p.nom, loge: l ? valeur(l[1]) : '', doute: !!(l && l.aConfirmer) };
    });
    // Énergie : plan d'implantation, document technique, puis besoins de chaque plateau
    G.energie = [];
    if (M.plan && M.plan.R && M.plan.R.energie) {
      M.plan.R.energie.notes.forEach(function (n) { G.energie.push(['Scène (plan)', n, '', 'Plan d\'implantation']); });
      M.plan.R.energie.items.forEach(function (x) { G.energie.push(['Scène (plan)', x[0] + ' × ' + x[1], '', 'Plan d\'implantation']); });
    }
    (R.TECH_INFO || []).filter(function (r) { return /lectricit/i.test(r[0]); }).forEach(function (r) { G.energie.push(['Arrivées', r[2] ? [r[1], 1] : r[1], '', 'Document technique']); });
    P.forEach(function (p) {
      lignes((p.r || {}).energie, 3).forEach(function (x) { var r = [valeur(x[0]), valeur(x[1]), valeur(x[2]), p.nom]; G.energie.push(x.aConfirmer ? r.map(function (v) { return [v, 1]; }) : r); });
    });
    return G;
  }
  function contactsPlateau(p, R, B) {
    var L = [], vus = {};
    // Une même personne n'apparaît qu'une fois : même téléphone, même e-mail ou même nom
    var ajoute = function (x) {
      if (!x[1] && !x[2] && !x[3]) return;
      var cles = numeros(x[2]).map(function (n) { return 't' + n; }).concat(x[3] ? ['m' + norm(x[3]).trim()] : [], x[1] ? ['n' + norm(x[1]).trim()] : []);
      if (cles.some(function (k) { return vus[k]; })) return;
      cles.forEach(function (k) { vus[k] = 1; }); L.push(x);
    };
    var r = p.r || {};
    if (r.contact) ajoute([r.contact.role || 'Contact technique', r.contact.nom || '', r.contact.tel || '', r.contact.mail || '', 'tech']);
    (r.contacts || []).forEach(function (c) { ajoute([c.role || 'Contact', c.nom || '', c.tel || '', c.mail || '']); });
    p.membres.forEach(function (m) {
      contactsTech(R, B).filter(function (x) { return x.artiste && x.artiste.id === m.id; }).forEach(function (x) { ajoute([x.c[0], x.c[1] || '', x.c[2] || '', x.c[3] || '']); });
      var g = B.log[m.id];
      if (g && (g.contact_nom || g.contact_tel)) ajoute([m.nom + ' · contact sur place', g.contact_nom || '', g.contact_tel || '', '']);
    });
    return L;
  }
  function planning(Pl, B, R) {
    var notes = {};
    Object.keys((R && R.PLAN_NOTES) || {}).forEach(function (k) { notes[norm(k.replace(/\s*\([^)]*\)\s*$/, ''))] = R.PLAN_NOTES[k]; });
    var note = function (lib) { var n = notes[norm(String(lib).replace(/\s*\([^)]*\)\s*$/, ''))]; return n && n[0] ? (n[1] ? [n[0], 1] : n[0]) : ''; };
    var ligne = function (d, f, lib, k, nt) {
      var r = [hm(d) + (f && f !== d ? ' à ' + hm(f) : ''), f && minutes(f) > minutes(d) ? duree(minutes(f) - minutes(d)) : '', lib, nt !== undefined ? nt : note(lib)];
      if (k) r.k = k; return r;
    };
    var hyp = 'hypothèse, ' + aCaler(R);
    var ven = Pl.filter(function (p) { return p.l.balance_jour === 'vendredi' && hhmm(p.l.balance_debut); })
      .sort(function (x, y) { return hhmm(x.l.balance_debut) < hhmm(y.l.balance_debut) ? -1 : 1; });
    var L = [];
    var j1 = []; j1.jour = jourLong(JOURS.vendredi); L.push(j1);
    L.push(['À caler', '', 'Montage scène, son et lumière (GL Events, Ainterexpo)', note('Montage scène, son et lumière') || ['Horaires à caler par la direction technique ; les balances du vendredi en dépendent', 1]]);
    ven.forEach(function (p) { var r = ligne(p.l.balance_debut, hhmm(p.l.balance_fin), 'Balance ' + p.nom + ' (hypothèse)'); r[3] = [valeur(note('Balance ' + p.nom)) ? valeur(note('Balance ' + p.nom)) + ' ; ' + hyp : hyp, 1]; r.k = 'hyp'; L.push(r); });
    var j2 = []; j2.jour = jourLong(JOUR_J); L.push(j2);
    var S = [];
    Pl.forEach(function (p) {
      var a = B.art[p.l.id] || {};
      if (a.arr) { var ra = ligne(a.arr, a.inst || null, p.nom + ' : arrivée et déchargement'); S.push([a.arr, ra]); }
      if (a.inst) { var fi = p.l.balance_jour !== 'vendredi' && hhmm(p.l.balance_debut) > a.inst ? hhmm(p.l.balance_debut) : null; var ri = ligne(a.inst, fi, p.nom + ' : installation (hypothèse)'); ri.k = 'hyp'; S.push([a.inst, ri]); }
    });
    var bs = Pl.filter(function (p) { return p.l.balance_jour !== 'vendredi' && hhmm(p.l.balance_debut); })
      .sort(function (x, y) { return hhmm(x.l.balance_debut) < hhmm(y.l.balance_debut) ? -1 : 1; });
    bs.forEach(function (p) {
      var d = hhmm(p.l.balance_debut), f = hhmm(p.l.balance_fin), lib = (p.l.balance_jour === 'line_check' ? 'Line check ' : 'Balance ') + p.nom;
      var r = ligne(d, f, lib + (confirme(p.statut) ? '' : marque(p.statut).replace(/\)$/, ',')) + (confirme(p.statut) ? ' (' : ' ') + 'hypothèse)'); var n0 = valeur(note(lib));
      r[3] = [(n0 ? n0 + ' ; ' : '') + hyp, 1]; r.k = 'hyp'; S.push([d, r]);
    });
    // Balances au jour décidé sans heure : avant l'ouverture, créneau à confirmer
    Pl.filter(function (p) { return sansHeure(p.l); }).forEach(function (p) {
      var lib = 'Balance ' + p.nom, n0 = valeur(note(lib)), r = ['Avant ' + hm(OUVERTURE), '', lib + ' (créneau à confirmer)', [(n0 ? n0 + ' ; ' : '') + aConfirmer(R), 1]];
      r.k = 'hyp'; S.push([OUVERTURE, r]);
    });
    S.push([OUVERTURE, ligne(OUVERTURE, null, 'Ouverture des portes au public', 3)]);
    var ps = Pl.filter(function (p) { return hhmm(p.l.passage_debut); }), prec = null;
    ps.forEach(function (p) {
      var d = hhmm(p.l.passage_debut), f = hhmm(p.l.passage_fin);
      // Au-delà de 45 min entre deux concerts, ce n'est plus un changement : le plateau est libre
      if (prec && d > prec) S.push([prec, ligne(prec, d, (minutes(d) - minutes(prec) > 45 ? 'Plateau libre avant ' : 'Changement de plateau avant ') + p.nom, 3)]);
      if (hhmm(p.l.line_check)) { var rl = ligne(hhmm(p.l.line_check), null, 'Line check ' + p.nom + ' (hypothèse)'); rl[3] = [hyp, 1]; rl.k = 'hyp'; S.push([hhmm(p.l.line_check), rl]); }
      S.push([d, ligne(d, f, p.nom + marque(p.statut), 2, note(p.nom))]);
      prec = f || d;
    });
    S.push([FERMETURE, ligne(FERMETURE, null, 'Fin du festival, démontage', 0, ['Horaires à caler par la direction technique', 1])]);
    S.sort(function (x, y) { return x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0; }).forEach(function (x) { L.push(x[1]); });
    return L;
  }

  // ---------------------------------------------------------------- PDF du rider (A4 portrait, texte cherchable)
  function kv(P, L, titre, o) {
    L = lignes(L, 2); if (!L.length) return;
    if (titre) section(P, titre);
    tableau(P, null, L.map(function (r) { return [r[0], r.aConfirmer ? [r[1], 1] : r[1]]; }), Object.assign({ cle: true, taille: 8.6, colonnes: { 0: { cellWidth: 44 } } }, o || {}));
  }
  function grille(P, L, cols, titre, o) {
    L = lignes(L, cols.length); if (!L.length) return;
    if (titre) section(P, titre);
    tableau(P, cols, L.map(function (r) { return r.aConfirmer ? r.map(function (v) { return [v, 1]; }) : r; }), Object.assign({ taille: 8.4 }, o || {}));
  }
  async function riderPdf(M, seul) {
    var res = await preparer();
    M = M || await modeleRider();
    var P = nouveau(res, false);
    var nouvellePage = function (t, note) { P.doc.addPage('a4', 'p'); petitTitre(P, t, note || ('Rider technique global' + (M.version ? ' · ' + M.version : ''))); };
    // Un rider par plateau confirmé ; les créneaux en option restent dans la vue d'ensemble
    var plateaux = seul ? M.plateaux.filter(function (p) { return p.id === seul; }) : M.plateaux.filter(function (p) { return confirme(p.statut); });
    if (!seul) {
      entete(P, 'RIDER TECHNIQUE GLOBAL', { lib: 'Scène du festival', nom: '', note: M.version ? '· ' + M.version : '' },
        [['Date', 'Samedi 17 avril 2027, portes de 11h à 22h'], ['Lieu', LIEU], ['Organisateur', ORGA]]);
      section(P, 'Informations générales');
      tableau(P, null, M.info.map(function (r) { return r[2] ? [r[0], [r[1], 1]] : [r[0], r[1]]; }), { cle: true, taille: 8.6, colonnes: { 0: { cellWidth: 36 } } });
      section(P, 'Contacts');
      tableau(P, ['Rôle', 'Nom', 'Téléphone', 'E-mail'], M.contacts, { taille: 8.4, colonnes: { 0: { cellWidth: 44 }, 2: { cellWidth: 32 } } });
      if (M.regles.length) { section(P, 'Principes'); tableau(P, null, M.regles.map(function (r) { return [r[0], r[1]]; }), { cle: true, taille: 8.6, colonnes: { 0: { cellWidth: 36 } } }); }
      paragraphe(P, 'Surligné : à confirmer, à valider ou à recevoir. Balances et line checks : hypothèses de travail, ' + M.aCaler + '. Aucun montant d\'artiste dans ce document.');
      // Fiche technique du festival, d'après le plan d'implantation
      nouvellePage('FICHE TECHNIQUE DU FESTIVAL', M.plan ? 'Plan d\'implantation' + (M.plan.rev ? ' rév. ' + M.plan.rev : '') : '');
      if (M.plan && M.plan.R) {
        RUBRIQUES_PLAN.forEach(function (k) {
          var g = M.plan.R[k[0]]; if (!g || (!g.notes.length && !g.items.length)) return;
          section(P, k[1]);
          g.notes.forEach(function (n) { paragraphe(P, n, { couleur: TEXTE, taille: 8.8 }); });
          if (g.items.length) tableau(P, ['Qté', 'Désignation (plan)'], g.items.map(function (x) { return [String(x[0]), x[1]]; }), { taille: 8.2, colonnes: { 0: { cellWidth: 14, halign: 'right' } } });
        });
        paragraphe(P, 'Lu dans le plan « ' + M.plan.nom + ' »' + (M.plan.rev ? ', révision ' + M.plan.rev : '') + (M.plan.maj ? ', mis à jour le ' + new Date(M.plan.maj).toLocaleDateString('fr-FR') : '') + '. Le plan fait foi.');
      } else paragraphe(P, M.planLisible ? 'Plan d\'implantation illisible pour l\'instant.' : 'Plan d\'implantation : réservé à la rubrique Plan.');
      nouvellePage('PLANNING DE LA JOURNÉE');
      tableau(P, ['Horaire', 'Durée', 'Plateau', 'Remarques'], M.planning.map(function (r) { if (r.k === 'hyp') { var x = r.slice(); x.k = 3; return x; } return r; }), { taille: 8.2, colonnes: { 0: { cellWidth: 28 }, 1: { cellWidth: 16 }, 2: { cellWidth: 62 } } });
      paragraphe(P, 'Sur fond marine : les concerts. En gris : balances, line checks et installations en hypothèse de travail (' + M.aCaler + '), changements et repères.');
      section(P, 'Vue d\'ensemble des plateaux');
      tableau(P, ['Plateau et passage', 'Formation', 'Entrées', 'Retours', 'Backline', 'Balance', 'Rider'], M.ensemble.map(function (x) { return x.c; }), { taille: 7.2, colonnes: { 0: { cellWidth: 30, fontStyle: 'bold' }, 2: { cellWidth: 14 }, 6: { cellWidth: 20 } } });
      if (M.global) pagesConsolide(P, M, nouvellePage);
    } else {
      var p0 = plateaux[0];
      entete(P, 'RIDER TECHNIQUE', { lib: 'Plateau :', nom: p0 ? p0.nom : '', note: M.version ? '· ' + M.version : '' });
    }
    plateaux.forEach(function (p, i) {
      if (!seul || i > 0) nouvellePage(p.nom.toUpperCase(), 'Rider technique · ' + ETATS_RIDER[p.etat]);
      var r = p.r || {};
      tableau(P, null, [['Passage', p.passage], ['Balance', p.balance ? [(p.balanceSans ? '' : 'Hypothèse de travail : ') + p.balance + ', ' + (p.balanceSans ? p.balanceTag : M.aCaler), 1] : ['À caler, ' + M.aCaler, 1]],
        ['Document reçu', r.version || ['Rien reçu', 1]], ['État du rider', ETATS_RIDER[p.etat] + (r.valide_le ? ', le ' + new Date(r.valide_le).toLocaleDateString('fr-FR') : '')]].concat(r.consigne ? [['Consigne', [r.consigne, 1]]] : []),
        { cle: true, taille: 8.8, colonnes: { 0: { cellWidth: 36 } } });
      if (p.contacts.length) { section(P, 'Contacts'); tableau(P, ['Rôle', 'Nom', 'Téléphone', 'E-mail'], p.contacts.map(function (c) { return c.slice(0, 4); }), { taille: 8.2, colonnes: { 0: { cellWidth: 40 }, 2: { cellWidth: 32 } } }); }
      // Toutes les rubriques de la fiche, dans l'ordre : contenu, « Manque » ou « Sans objet »
      sectionsPlateau(r).forEach(function (sx) {
        if (sx.etat === 'np') return;
        if (sx.etat !== 'ok') { section(P, sx.titreN); manqueLigne(P, sx.etat === 'sans' ? sx.sans : 'Non reçu : à demander au contact technique.', sx.etat === 'manque'); return; }
        if (sx.type === 'texte') { section(P, sx.titreN); paragraphe(P, sx.lignes[0], { couleur: TEXTE, taille: 8.8 }); return; }
        if (sx.type === 'kv') { kv(P, r[sx.k], sx.titreN); return; }
        grille(P, r[sx.k], sx.cols, sx.titreN, sx.type === 'patch' ? { colonnes: { 0: { cellWidth: 12 }, 3: { cellWidth: 30 } } } : sx.type === 'backline' ? { colonnes: { 1: { cellWidth: 12, halign: 'right' }, 2: { cellWidth: 24 } } } : {});
        if (sx.type === 'patch' && r.patch_note) paragraphe(P, r.patch_note);
      });
      var np = sectionsPlateau(r).filter(function (sx) { return sx.etat === 'np'; }).map(function (sx) { return sx.titre.toLowerCase(); });
      if (np.length) paragraphe(P, 'Non précisé dans les documents reçus : ' + np.join(', ') + '.');
      var pts = pointsPlateau(r);
      if (pts.length) { section(P, 'À trancher par la direction technique'); tableau(P, ['Point', 'Détail', 'Décision'], pts.map(function (x) { return [x.t, x.d || '', x.decision ? x.decision : ['À trancher', 1]]; }), { taille: 8.2, colonnes: { 0: { cellWidth: 40 } } }); }
      if (p.ecarts.length) { section(P, 'Écarts avec le matériel prévu'); tableau(P, ['Poste', 'Besoin', 'Devis GL Events', 'Statut'], p.ecarts, { taille: 8, colonnes: { 0: { cellWidth: 32 } } }); }
      if (p.manque.length) { section(P, 'Ce qui manque encore'); tableau(P, null, p.manque.map(function (x) { return ['À recevoir', [x, 1]]; }), { cle: true, taille: 8.6, colonnes: { 0: { cellWidth: 30 } } }); }
      if (p.docs.length) { section(P, 'Fichiers reçus'); tableau(P, ['Document', 'Date'], p.docs.map(function (d) { return [d.titre, d.date_doc ? new Date(d.date_doc + 'T12:00:00').toLocaleDateString('fr-FR') : '']; }), { taille: 8.4, colonnes: { 1: { cellWidth: 30 } } }); }
    });
    if (!seul && M.materiel) {
      nouvellePage('MATÉRIEL ET DEVIS GL EVENTS');
      tableau(P, ['Poste', 'Besoin maximum', 'Demandé par', 'Devis GL Events', 'Statut'], M.materiel, { taille: 7.8, colonnes: { 0: { cellWidth: 30, fontStyle: 'bold' } } });
      if (M.textes.materiel) paragraphe(P, M.textes.materiel);
    }
    if (!seul && M.actions && M.actions.length) {
      nouvellePage('POINTS OUVERTS');
      tableau(P, ['Point', 'Artiste', 'Action', 'Échéance'], M.actions, { taille: 8, colonnes: { 0: { cellWidth: 46, fontStyle: 'bold' }, 1: { cellWidth: 30 }, 3: { cellWidth: 34 } } });
    }
    return finir(P, seul && plateaux[0] ? 'FLORE-2027-Rider-technique-' + plateaux[0].id + '.pdf' : 'FLORE-2027-Rider-technique-global.pdf', 'Direction technique · ' + ORGA);
  }
  /** Une rubrique vide : « Manque » en rouge clair, « Sans objet » en clair. */
  function manqueLigne(P, t, manque) {
    tableau(P, null, [[manque ? 'Manque' : 'Sans objet', t]], { taille: 8.6, colonnes: { 0: { cellWidth: 30, fillColor: manque ? MANQUE : TH, textColor: manque ? ROUGE : TEXTE, fontStyle: 'bold' } } });
  }
  /** Pages du rider consolidé : patch commun, retours, backline mutualisé, balances, énergie. */
  function pagesConsolide(P, M, nouvellePage) {
    var G = M.global, noms = G.plateaux.map(function (p) { return p.nom; });
    nouvellePage('RIDER CONSOLIDÉ', 'Toutes les fiches, plateau par plateau');
    section(P, 'Patch commun · ' + G.patch.max + ' entrées au plus sur un plateau');
    if (G.patch.lignes.length) tableau(P, ['N°'].concat(G.patch.cols), G.patch.lignes, { taille: 7.4, colonnes: { 0: { cellWidth: 9, fontStyle: 'bold' } } });
    paragraphe(P, 'Numérotation de chaque fiche. ' + (G.patch.sans.length ? 'Sans patch reçu : ' + G.patch.sans.join(', ') + '.' : 'Tous les plateaux ont un patch.'));
    section(P, 'Retours');
    tableau(P, ['Plateau', 'In-ear stéréo', 'Wedges', 'Remarque'], G.retours.map(function (x) {
      return [x.nom, x.vide ? ['À recevoir', 1] : String(x.ie), x.vide ? '' : String(x.we), x.vide ? ['Aucun retour précisé', 1] : x.doute ? ['Une ligne au moins à confirmer', 1] : ''];
    }).concat([(function () { var t = ['Besoin maximal', String(Math.max.apply(null, G.retours.map(function (x) { return x.ie; }).concat(0))), String(Math.max.apply(null, G.retours.map(function (x) { return x.we; }).concat(0))), 'Sur un même plateau']; t.k = 'fort'; return t; })()]),
      { taille: 8.2, colonnes: { 0: { cellWidth: 40, fontStyle: 'bold' }, 1: { cellWidth: 24, halign: 'right' }, 2: { cellWidth: 18, halign: 'right' } } });
    section(P, 'Backline mutualisé (fourni par le festival)');
    var col = {}; col[0] = { cellWidth: 46, fontStyle: 'bold' }; noms.forEach(function (n, i) { col[i + 1] = { halign: 'right', cellWidth: 16 }; }); col[noms.length + 1] = { halign: 'right', cellWidth: 16, fontStyle: 'bold' };
    tableau(P, ['Élément'].concat(noms).concat(['Besoin max']), G.backline.map(function (b) {
      var r = [b.nom].concat(b.q.map(function (q) { return q ? String(q) : ''; })).concat([String(b.max)]);
      return b.doute ? r.map(function (v, i) { return i ? v : [v, 1]; }) : r;
    }), { taille: 7.2, colonnes: col });
    paragraphe(P, 'Besoin max : le plus grand nombre demandé par un même plateau (les plateaux se succèdent). Surligné : au moins un plateau doit confirmer.');
    if (G.apporte.length) { section(P, 'Apporté par les artistes'); tableau(P, ['Élément', 'Plateau', 'Remarque'], G.apporte.map(function (x) { return x[3] ? [[x[0], 1], x[1], x[2]] : [x[0], x[1], x[2]]; }), { taille: 8, colonnes: { 0: { cellWidth: 50 }, 1: { cellWidth: 34 } } }); }
    section(P, 'Planning des balances (hypothèses de travail, ' + M.aCaler + ')');
    tableau(P, ['Plateau', 'Passage', 'Demandé dans la fiche', 'Créneau de travail'], G.balances.map(function (x) {
      return [x.nom, x.passage, x.demande || ['Non précisé', 1], x.creneau ? [x.creneau + ' (' + x.tag + ')', 1] : ['À caler', 1]];
    }), { taille: 8, colonnes: { 0: { cellWidth: 34, fontStyle: 'bold' } } });
    section(P, 'Loges');
    tableau(P, ['Plateau', 'Loge'], G.loges.map(function (x) { return [x.nom, x.loge ? (x.doute ? [x.loge, 1] : x.loge) : ['À préciser', 1]]; }), { taille: 8, colonnes: { 0: { cellWidth: 40, fontStyle: 'bold' } } });
    section(P, 'Besoins électriques de la scène');
    if (G.energie.length) tableau(P, ['Où', 'Alimentation', 'Usage', 'Source'], G.energie, { taille: 7.8, colonnes: { 0: { cellWidth: 26 }, 3: { cellWidth: 30 } } });
    else paragraphe(P, 'Aucun besoin électrique précisé pour l\'instant.');
  }
  /** Points à trancher d'un plateau : ceux de l'organisation (trancher) puis les questions de la direction technique (points). */
  function pointsPlateau(r) {
    var L = [];
    (r.trancher || []).forEach(function (x, i) { if (Array.isArray(x) && x[0]) L.push({ id: 't' + i, t: x[0], d: x[1] || '', source: 'organisation', decision: ((r.decisions || {})['t' + i] || {}).t || '', dec: (r.decisions || {})['t' + i] || null }); });
    (r.points || []).forEach(function (x) { if (x && x.t) L.push({ id: x.id, t: x.t, d: x.d || '', source: 'dt', par: x.par, le: x.le, decision: x.decision || '', dec: x.decision ? { t: x.decision, le: x.reglee_le, par: x.reglee_par } : null }); });
    return L;
  }
  var COL_PLATEAU = ['Plateau et passage', 'Formation', 'Entrées', 'Retours', 'Backline', 'Balance', 'Rider'];

  var FLORE_ART_PDF = window.FLORE_ART_PDF = {
    feuilleDeRoute: feuilleDeRoute, ficheTechnique: ficheTechnique, synthese: synthese, rider: riderPdf, modeleRider: modeleRider,
    texte: texte, valeur: valeur, aValider: aValider, COL_PLATEAU: COL_PLATEAU, dernier: null, sansApercu: false,
    ETATS_RIDER: ETATS_RIDER, COLS: COLS, RUBRIQUES_PLAN: RUBRIQUES_PLAN, lignes: lignes, pointsPlateau: pointsPlateau, manquesPlateau: manquesPlateau,
    sectionsPlateau: sectionsPlateau,
    viderCache: function () { riderCache = null; planCache = null; },
    /** Bouton occupé pendant la préparation ; message d'erreur dans le toast du QG. */
    avecBouton: function (b, f) {
      if (b && b.disabled) return Promise.resolve();
      var avant = b ? b.textContent : '';
      if (b) { b.disabled = true; b.textContent = 'Préparation du PDF…'; }
      return Promise.resolve().then(f).then(function () {
        if (window.QG && window.QG.toast) window.QG.toast(FLORE_ART_PDF.dernier && FLORE_ART_PDF.dernier.apercu ? 'PDF prêt' : 'PDF téléchargé');
      }, function (e) {
        if (window.QG && window.QG.toast) window.QG.toast((e && e.message && /Bibliothèque|Police|introuvable/.test(e.message)) ? e.message : 'PDF impossible pour l\'instant. Vérifiez votre connexion et réessayez.');
        if (window.console) console.warn(e);
      }).then(function () { if (b && b.isConnected) { b.disabled = false; b.textContent = avant; } });
    }
  };
})();
