// FLORE 2027 · Dashboard · Artistes : documents PDF (feuille de route, fiche technique, synthèse, rider technique global)
// Les PDF se construisent dans le navigateur avec jsPDF 2.5.1 et jspdf-autotable (CDN, chargés à la demande), en texte
// (lisible, cherchable), typo Inter (assets/fonts/Inter-*.ttf), design « régie » : papier blanc, marine pour la structure.
// Tout se lit dans les tables communes avec les droits de la personne connectée : artistes_liste() (horaires, sans notes),
// artistes (fiche_tech, seulement avec la rubrique artistes), artistes_logistique, artistes_docs (riders), et le document
// du directeur technique (outils_docs « technique-rider », rubrique technique). La base décide ; ici, rien n'est écrit.
// Aucun montant d'artiste, sauf dans la synthèse « avec le budget » (droit artistes_contrats, lignes comptées de
// artistes_couts). Aucune donnée réelle dans ce fichier.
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
  var TH = [245, 241, 232], VOILE = [228, 239, 248], A_VALIDER = [252, 236, 214], GRIS = [125, 139, 153];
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

  function chargerScript(src) {
    chargerScript.cache = chargerScript.cache || {};
    if (!chargerScript.cache[src]) chargerScript.cache[src] = new Promise(function (ok, ko) {
      var s = document.createElement('script'); s.src = src; s.onload = ok;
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
      docs ? c.from('artistes_docs').select('id,artiste_id,categorie,titre,date_doc').eq('categorie', 'rider').order('ordre') : vide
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
  /** Plateaux : les artistes qui partagent le même passage et la même entrée technique ne font qu'une ligne. */
  function plateaux(B, R) {
    var P = [];
    trierParPassage(B.liste).forEach(function (l) {
      var e = entreeTech(l, R);
      var p = P.find(function (x) { return x.l.passage_debut && x.l.passage_debut === l.passage_debut && x.l.passage_fin === l.passage_fin && (x.e === e || (!e && !x.e && x.l.balance_debut === l.balance_debut)); });
      if (p) p.membres.push(l); else P.push({ l: l, e: e, membres: [l] });
    });
    P.forEach(function (p) {
      p.nom = p.membres.map(function (m) { return m.nom; }).join(' & ');
      p.statut = p.membres.some(function (m) { return confirme(m.statut); }) ? 'confirme' : p.l.statut;
    });
    return P;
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
    if (hhmm(l.balance_debut)) {
      var bd = minutes(l.balance_debut), bf = minutes(l.balance_fin);
      E.push({ d: JOURS[l.balance_jour] || JOUR_J, h: hhmm(l.balance_debut),
        q: (l.balance_jour === 'line_check' ? 'Line check sur scène' : 'Balance, ' + sc) + (bf > bd ? ' (' + duree(bf - bd) + ')' : '') });
      if (bf > bd) E.push({ d: JOURS[l.balance_jour] || JOUR_J, h: hhmm(l.balance_fin), q: 'Fin de la balance' });
    }
    if (hhmm(l.line_check)) E.push({ d: JOUR_J, h: hhmm(l.line_check), q: 'Line check pendant le changement de plateau' });
    E.push({ d: JOUR_J, h: OUVERTURE, q: 'Ouverture des portes au public', rep: true });
    if (hhmm(l.passage_debut)) {
      var rdv = hhmm(l.line_check) ? minutes(l.line_check) - 10 : minutes(l.passage_debut) - 15;
      E.push({ d: JOUR_J, h: depuisMinutes(rdv), q: 'Rendez-vous backstage' });
      E.push({ d: JOUR_J, h: hhmm(l.passage_debut), q: 'VOTRE PASSAGE · ' + sc + (l.passage_duree ? ' · set de ' + l.passage_duree : ''), k: 2 });
      if (hhmm(l.passage_fin)) E.push({ d: JOUR_J, h: hhmm(l.passage_fin), q: 'Fin du set, plateau libéré' });
    }
    E.push({ d: JOUR_J, h: FERMETURE, q: 'Fin du festival', rep: true });
    if (hhmm(g.depart_heure)) E.push({ d: g.depart_date || JOUR_J, h: hhmm(g.depart_heure), q: 'Départ' + (lieu(g.depart_moyen, g.depart_lieu) ? ' · ' + lieu(g.depart_moyen, g.depart_lieu) : '') + (g.depart_date ? '' : ' (jour à confirmer)') });
    return E.sort(function (x, y) { return x.d < y.d ? -1 : x.d > y.d ? 1 : x.h < y.h ? -1 : x.h > y.h ? 1 : (x.rep ? -1 : 1); });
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
    place(P, 22);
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
  var STYLE = { font: 'Inter', fontSize: 9, textColor: TEXTE, lineColor: TRAIT, lineWidth: 0.2, cellPadding: { top: 1.6, bottom: 1.6, left: 2.2, right: 2.2 }, valign: 'top', overflow: 'linebreak' };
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
    var blob = P.doc.output('blob');
    FLORE_ART_PDF.dernier = { nom: nom, pages: P.doc.getNumberOfPages(), taille: blob.size };
    telecharger(blob, nom);
    return FLORE_ART_PDF.dernier;
  }

  // ================================================================== Feuille de route d'un artiste (aucun montant)
  function pagesFeuille(P, l, B, R) {
    var g = B.log[l.id] || {}, a = B.art[l.id] || {};
    entete(P, 'FEUILLE DE ROUTE', { lib: 'Artiste :', nom: l.nom, note: confirme(l.statut) ? '' : '(' + (STATUTS[l.statut] || l.statut) + ', document de travail)' });
    // Horaires, jour par jour
    section(P, 'Horaires');
    var lignes = [], jour = null;
    programme(l, B).forEach(function (e) {
      if (e.d !== jour) { jour = e.d; var j = []; j.jour = jourLong(e.d); lignes.push(j); }
      var r = [hm(e.h), e.q]; if (e.k) r.k = e.k; if (e.rep) r.k = 3; lignes.push(r);
    });
    tableau(P, null, lignes, { colonnes: { 0: { cellWidth: 20, fontStyle: 'bold' } } });
    paragraphe(P, 'Horaires provisoires : ils vous seront confirmés avant le festival.');
    // Lieu et accès
    section(P, 'Lieu et accès');
    tableau(P, null, [['Adresse', LIEU], ['Scène', scene(l, B)], ['Point d\'arrivée', g.arrivee_lieu || ['À confirmer', 1]], ['Loge', g.loge || ['À confirmer', 1]]],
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
    var bal = hhmm(l.balance_debut) ? (l.balance_jour === 'vendredi' ? 'Vendredi 16 avril' : 'Samedi 17 avril') + ', ' + hm(l.balance_debut) + (hhmm(l.balance_fin) ? ' à ' + hm(l.balance_fin) : '') + (l.balance_jour === 'line_check' ? ' (line check)' : '') : ['À définir', 1];
    tableau(P, null, [['Scène', scene(l, B)],
      ['Passage', hhmm(l.passage_debut) ? 'Samedi 17 avril, ' + hm(l.passage_debut) + (hhmm(l.passage_fin) ? ' à ' + hm(l.passage_fin) : '') + (l.passage_duree ? ' · ' + l.passage_duree : '') : ['À définir', 1]],
      ['Balance', bal], ['Line check', hhmm(l.line_check) ? 'Samedi 17 avril, ' + hm(l.line_check) : 'Aucun']], { cle: true, colonnes: { 0: { cellWidth: 40 } } });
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
      if (a.inst) E.push({ d: JOUR_J, h: a.inst, q: 'Installation', a: nom, i: '' });
      if (hhmm(l.balance_debut)) E.push({ d: JOURS[l.balance_jour] || JOUR_J, h: hhmm(l.balance_debut), q: l.balance_jour === 'line_check' ? 'Line check' : 'Balance', a: nom, i: hhmm(l.balance_fin) ? 'jusqu\'à ' + hm(l.balance_fin) : '' });
      if (hhmm(l.line_check)) E.push({ d: JOUR_J, h: hhmm(l.line_check), q: 'Line check', a: nom, i: 'pendant le changement de plateau' });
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
    paragraphe(P, 'Les artistes en option ou pressentis sont marqués comme tels. Les artistes annulés ne figurent pas dans ce document.');
    place(P, 70);
    section(P, 'Tous les artistes');
    var retards = opts.retards || {};
    tableau(P, ['Artiste', 'Horaires', 'Arrivée', 'Départ', 'Hébergement', 'Transport', 'Accomp.', 'En retard'], L.map(function (l) {
      var g = B.log[l.id] || {}, acc = accompagnants(g), n = Math.max(Number(g.accompagnants) || 0, acc.length);
      var quand = function (p) { return [g[p + '_date'] ? jourCourt(g[p + '_date']) : '', hm(g[p + '_heure'])].filter(Boolean).join(' ') || ['À caler', 1]; };
      var hor = [hhmm(l.passage_debut) ? 'Passage ' + hm(l.passage_debut) + (hhmm(l.passage_fin) ? ' à ' + hm(l.passage_fin) : '') : 'Passage à définir',
        hhmm(l.balance_debut) ? (l.balance_jour === 'line_check' ? 'Line check ' : 'Balance ') + (l.balance_jour === 'vendredi' ? 'ven. ' : 'sam. ') + hm(l.balance_debut) : '',
        hhmm(l.line_check) ? 'Line check ' + hm(l.line_check) : ''].filter(Boolean).join('\n');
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
  /** Le modèle du rider : planning et synthèse plateau depuis les tables à jour, le reste depuis le document technique. */
  async function modeleRider() {
    var B = await lireBase(), R = await lireRider().catch(function () { return null; });
    var Pl = plateaux(B, R), M = { technique: !!R, version: R ? R.TECH_VERSION || '' : '', lit: B.lit };
    var passages = Pl.filter(function (p) { return hhmm(p.l.passage_debut); });
    var nonConf = Pl.filter(function (p) { return !confirme(p.statut); }).length;
    // Informations générales : la ligne « Public » est recalculée depuis le line-up
    var pub = 'Samedi ' + hm(OUVERTURE) + ' à ' + hm(FERMETURE) + (passages.length ? ' ; ' + passages.length + ' passages de ' + hm(passages[0].l.passage_debut) + ' à ' +
      hm(passages.reduce(function (m, p) { return hhmm(p.l.passage_fin) > m ? hhmm(p.l.passage_fin) : m; }, '00:00')) + (nonConf ? ', dont ' + nonConf + ' en option ou pressentis' : '') : '');
    M.info = R && R.TECH_INFO ? R.TECH_INFO.map(function (r) { return r[0] === 'Public' ? ['Public', pub] : r; }) : [['Lieu', LIEU], ['Public', pub]];
    // Contacts : document technique, puis contacts sur place et techniciens des artistes (logistique, si lisible)
    var C = contactsTech(R, B).filter(function (r) { return !r.autres; }).map(function (r) { var x = r.c.slice(0, 4); while (x.length < 4) x.push(''); if (r.k) x[0] = [x[0], 1]; return x; });
    var vus = {}; C.forEach(function (x) { numeros(x[2]).forEach(function (n) { vus[n] = 1; }); vus[norm(x[1])] = 1; });
    var sans = [];
    B.liste.forEach(function (l) {
      var g = B.log[l.id], a = 0;
      if (contactsTech(R, B).some(function (r) { return r.artiste && r.artiste.id === l.id; })) a++;
      if (g && (g.contact_nom || g.contact_tel)) {
        if (!(g.contact_tel && vus[chiffres(g.contact_tel)])) C.push([l.nom + ' · contact sur place', g.contact_nom || '', g.contact_tel || '', '']);
        a++;
      }
      accompagnants(g).filter(function (p) { return /son|r[ée]gie|techni|backline|lumi|light|plateau|ing[ée]/i.test(p.role || ''); }).forEach(function (p) {
        if (!vus[norm(p.nom)]) { C.push([l.nom + ' · ' + p.role, p.nom, '', '']); vus[norm(p.nom)] = 1; }
      });
      if (!a) sans.push(l.nom);
    });
    if (!C.some(function (x) { return x[3] === CONTACT_FLORE; })) C.unshift(['Organisation FLORE', '', '', CONTACT_FLORE]);
    if (sans.length && (B.lit.log || R)) { var s = ['Sans contact', [sans.join(', '), 1], '', '']; C.push(s); }
    M.contacts = C;
    M.regles = R && R.TECH_RULES ? R.TECH_RULES : [];
    M.planning = planning(Pl, B, R);
    M.plateau = Pl.map(function (p) {
      var l = p.l, e = p.e || {}, ft = {};
      p.membres.forEach(function (m) { lignesRider(m, B).forEach(function (r) { var k = norm(r[0]); if (!ft[k]) ft[k] = r[1]; }); });
      var de = function (cles) { for (var i = 0; i < cles.length; i++) if (ft[cles[i]]) return ft[cles[i]]; return null; };
      var ou = function (v, cles) { return valeur(v) ? v : de(cles) || ['À recevoir', 1]; };
      var bal = hhmm(l.balance_debut) ? (l.balance_jour === 'vendredi' ? 'Ven. ' : 'Sam. ') + hm(l.balance_debut) + (hhmm(l.balance_fin) ? ' à ' + hm(l.balance_fin) : '') + (l.balance_jour === 'line_check' ? ' (line check)' : '') : '';
      if (hhmm(l.line_check)) bal += (bal ? ' ; ' : '') + 'line check ' + hm(l.line_check);
      var docs = []; p.membres.forEach(function (m) { (B.docs[m.id] || []).forEach(function (d) { docs.push(d.titre); }); });
      var besoins = p.membres.map(function (m) { return (B.log[m.id] || {}).besoins_tech; }).filter(Boolean).join(' ; ');
      var passage = hhmm(l.passage_debut) ? hm(l.passage_debut) + (hhmm(l.passage_fin) ? ' à ' + hm(l.passage_fin) : '') + (hhmm(l.passage_fin) ? '\n' + duree(minutes(l.passage_fin) - minutes(l.passage_debut)) : '') : 'Passage à définir';
      var fiche = valeur(e.ft) ? e.ft : de(['fiche technique']) || (docs.length ? 'PDF reçu : ' + docs.join(', ') : ['À recevoir', 1]);
      if (docs.length && valeur(e.ft)) fiche = [valeur(e.ft) + '\nPDF reçu : ' + docs.join(', '), aValider(e.ft) ? 1 : 0];
      return { ids: p.membres.map(function (m) { return m.id; }), slugs: p.membres.map(function (m) { return m.slug; }), statut: p.statut,
        c: [p.nom + marque(p.statut) + '\n' + passage, bal || ['À définir', 1], ou(e.form, ['formule', 'formation']), ou(e.ins, ['patch', 'entrees']), ou(e.ret, ['retours']), ou(e.mic, ['micros']),
          ou(e.back, ['backline', 'materiel', 'besoins minimum']), ou(e.pb, ['bandes', 'playback']), fiche], besoins: besoins };
    });
    M.besoins = M.plateau.filter(function (p) { return p.besoins; }).map(function (p) { return [valeur(p.c[0]).split('\n')[0], p.besoins]; });
    M.textes = R && R.TECH_TEXTES ? R.TECH_TEXTES : {};
    M.materiel = R && R.TECH_GEAR ? R.TECH_GEAR.map(function (r) { var x = (r.c || []).slice(); if (r.k) x.k = r.k; return x; }) : null;
    if (R) {
      var T = M.textes.patchs || [];
      M.patchs = [[T[0], (R.PATCH_DEION || []).concat(R.OUT_DEION || [])], [T[1], (R.PATCH_KMH || []).concat(R.OUT_KMH || [])], [T[2], R.PATCH_ESTL || []], ['Autres artistes :', R.PATCH_AUTRES || []]]
        .filter(function (x) { return x[0] && x[1].length; });
    } else M.patchs = null;
    M.actions = R && R.TECH_ACTIONS ? R.TECH_ACTIONS.map(function (r) { var x = (r.c || []).slice(); if (r.k && x.length) x[0] = [valeur(x[0]), 1]; return x; }) : null;
    M.artistes = trierParPassage(B.liste).map(function (l) { return { id: l.id, slug: l.slug, nom: l.nom, statut: l.statut }; });
    return M;
  }
  function planning(Pl, B, R) {
    var notes = {};
    Object.keys((R && R.PLAN_NOTES) || {}).forEach(function (k) { notes[norm(k.replace(/\s*\([^)]*\)\s*$/, ''))] = R.PLAN_NOTES[k]; });
    var note = function (lib) { var n = notes[norm(lib)]; return n ? (n[1] ? [n[0], 1] : n[0]) : ''; };
    var ligne = function (d, f, lib, k, nt) {
      var r = [hm(d) + (f && f !== d ? ' à ' + hm(f) : ''), f && minutes(f) > minutes(d) ? duree(minutes(f) - minutes(d)) : '', lib, nt !== undefined ? nt : note(lib)];
      if (k) r.k = k; return r;
    };
    var ven = Pl.filter(function (p) { return p.l.balance_jour === 'vendredi' && hhmm(p.l.balance_debut); })
      .sort(function (x, y) { return hhmm(x.l.balance_debut) < hhmm(y.l.balance_debut) ? -1 : 1; });
    var L = [];
    if (ven.length) {
      var j1 = []; j1.jour = jourLong(JOURS.vendredi); L.push(j1);
      var m = ['À caler', '', 'Montage scène, son et lumière', note('Montage scène, son et lumière') || ['Condition des balances du vendredi', 1]]; L.push(m);
      ven.forEach(function (p) { L.push(ligne(p.l.balance_debut, hhmm(p.l.balance_fin), 'Balance ' + p.nom)); });
    }
    var j2 = []; j2.jour = jourLong(JOUR_J); L.push(j2);
    var S = [];
    Pl.forEach(function (p) {
      var a = B.art[p.l.id] || {};
      if (a.arr) S.push([a.arr, ligne(a.arr, a.inst || null, p.nom + ' : arrivée et déchargement')]);
      if (a.inst) { var fi = p.l.balance_jour !== 'vendredi' && hhmm(p.l.balance_debut) > a.inst ? hhmm(p.l.balance_debut) : null; S.push([a.inst, ligne(a.inst, fi, p.nom + ' : installation')]); }
    });
    var bs = Pl.filter(function (p) { return p.l.balance_jour !== 'vendredi' && hhmm(p.l.balance_debut); })
      .sort(function (x, y) { return hhmm(x.l.balance_debut) < hhmm(y.l.balance_debut) ? -1 : 1; });
    var fin = null;
    bs.forEach(function (p) {
      var d = hhmm(p.l.balance_debut), f = hhmm(p.l.balance_fin);
      if (fin && d > fin) S.push([fin, ligne(fin, d, 'Battement', 3, '')]);
      S.push([d, ligne(d, f, (p.l.balance_jour === 'line_check' ? 'Line check ' : 'Balance ') + p.nom)]);
      if (f && (!fin || f > fin)) fin = f;
    });
    S.push([OUVERTURE, ligne(OUVERTURE, null, 'Ouverture des portes au public', 3)]);
    var ps = Pl.filter(function (p) { return hhmm(p.l.passage_debut); }), prec = null;
    ps.forEach(function (p) {
      var d = hhmm(p.l.passage_debut), f = hhmm(p.l.passage_fin);
      if (prec && d > prec) S.push([prec, ligne(prec, d, 'Changement avant ' + p.nom, 3)]);
      if (hhmm(p.l.line_check)) S.push([hhmm(p.l.line_check), ligne(hhmm(p.l.line_check), null, 'Line check ' + p.nom)]);
      var r = ligne(d, f, p.nom + marque(p.statut), 2, note(p.nom)); S.push([d, r]);
      prec = f || d;
    });
    S.push([FERMETURE, ligne(FERMETURE, null, 'Fin du festival, démontage', 0, ['Horaires à caler', 1])]);
    S.sort(function (x, y) { return x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0; }).forEach(function (x) { L.push(x[1]); });
    return L;
  }
  var COL_PLATEAU = ['Artiste et passage', 'Balance', 'Formation', 'Entrées', 'Retours', 'Micros', 'Backline et claviers', 'Playback', 'Fiche technique'];
  async function riderPdf(M) {
    var res = await preparer();
    M = M || await modeleRider();
    var P = nouveau(res, true), titre = function (t) { P.doc.addPage('a4', 'l'); petitTitre(P, t, 'Rider technique global' + (M.version ? ' · ' + M.version : '')); };
    entete(P, 'RIDER TECHNIQUE GLOBAL', { lib: 'Direction technique', nom: '', note: M.version ? '· ' + M.version : '' });
    var demi = (P.W - 2 * P.M - 8) / 2, y0 = P.y;
    section(P, 'Informations générales');
    P.doc.autoTable({ startY: P.y, body: M.info.map(function (r) { return [cellule(r[0], { fontStyle: 'bold', fillColor: r[2] ? A_VALIDER : TH }), cellule(r[2] ? [r[1], 1] : r[1])]; }),
      theme: 'grid', margin: { left: P.M, right: P.M + demi + 8, bottom: 18 }, styles: Object.assign({}, STYLE, { fontSize: 8.4 }), columnStyles: { 0: { cellWidth: 28 } } });
    var yg = P.doc.lastAutoTable.finalY, pg = P.doc.getCurrentPageInfo().pageNumber;
    P.y = y0; P.doc.setPage(1);
    P.doc.setFont('Inter', 'bold'); P.doc.setFontSize(10.5); P.doc.setTextColor.apply(P.doc, MARINE); P.doc.text('Contacts', P.M + demi + 8, P.y + 3.5);
    P.doc.autoTable({ startY: P.y + 6, head: [['Rôle', 'Nom', 'Téléphone', 'E-mail']], body: M.contacts.map(function (r) { return r.map(function (v) { return cellule(v); }); }),
      theme: 'grid', margin: { left: P.M + demi + 8, right: P.M, bottom: 18 }, styles: Object.assign({}, STYLE, { fontSize: 7.8 }),
      columnStyles: { 0: { cellWidth: 30 }, 1: { cellWidth: 33 }, 2: { cellWidth: 27 } },
      headStyles: { fillColor: MARINE, textColor: [255, 255, 255], fontStyle: 'bold', lineColor: MARINE } });
    // Les deux colonnes peuvent finir sur des pages différentes : on reprend sous la plus longue
    var yc = P.doc.lastAutoTable.finalY, pc = P.doc.getCurrentPageInfo().pageNumber;
    P.doc.setPage(Math.max(pg, pc));
    P.y = (pg === pc ? Math.max(yg, yc) : pg > pc ? yg : yc) + 6;
    if (M.regles.length) { section(P, 'Principes'); tableau(P, null, M.regles.map(function (r) { return [r[0], r[1]]; }), { cle: true, taille: 8.4, colonnes: { 0: { cellWidth: 46 } } }); }
    paragraphe(P, 'Horaires et synthèse plateau : lus dans les fiches des artistes (line-up à jour). ' + (M.technique ? 'Matériel, patchs et points ouverts : document de la direction technique.' : 'Matériel, patchs et points ouverts : réservés à la rubrique Technique.') + ' Surligné : à valider ou à recevoir.');
    titre('PLANNING DE PRODUCTION');
    tableau(P, ['Horaire', 'Durée', 'Plateau', 'Remarques'], M.planning, { taille: 8.4, colonnes: { 0: { cellWidth: 34 }, 1: { cellWidth: 18 }, 2: { cellWidth: 92 } } });
    paragraphe(P, 'Sur fond marine : les concerts. En gris : changements, battements et repères. Horaires provisoires, à confirmer avec chaque artiste.');
    titre('SYNTHÈSE PLATEAU · DANS L\'ORDRE DE PASSAGE');
    tableau(P, COL_PLATEAU, M.plateau.map(function (p) { return p.c; }), { taille: 7.4, colonnes: { 0: { cellWidth: 30, fontStyle: 'bold' }, 1: { cellWidth: 26 } } });
    if (M.textes.matrice) paragraphe(P, M.textes.matrice);
    if (M.besoins.length) { section(P, 'Besoins plateau saisis dans la logistique'); tableau(P, null, M.besoins, { cle: true, colonnes: { 0: { cellWidth: 46 } } }); }
    if (M.materiel) {
      titre('LISTE DE MATÉRIEL ET DEVIS GL EVENTS');
      tableau(P, ['Poste', 'Besoin maximum', 'Demandé par', 'Devis GL Events', 'Statut'], M.materiel, { taille: 8, colonnes: { 0: { cellWidth: 36, fontStyle: 'bold' } } });
      if (M.textes.materiel) paragraphe(P, M.textes.materiel);
    }
    if (M.patchs && M.patchs.length) {
      titre('PATCHS');
      M.patchs.forEach(function (x) { section(P, x[0]); tableau(P, null, x[1].map(function (r) { var c = [r[0], r[1]]; if (r[2]) c[1] = [r[1], 1]; return c; }), { cle: true, taille: 8.4, colonnes: { 0: { cellWidth: 30 } } }); });
    }
    if (M.actions && M.actions.length) {
      titre('POINTS OUVERTS');
      tableau(P, ['Point', 'Artiste', 'Action', 'Échéance'], M.actions, { taille: 8.4, colonnes: { 0: { cellWidth: 60, fontStyle: 'bold' }, 1: { cellWidth: 40 }, 3: { cellWidth: 46 } } });
    }
    return finir(P, 'FLORE-2027-Rider-technique-global.pdf', 'Direction technique · ' + ORGA);
  }

  var FLORE_ART_PDF = window.FLORE_ART_PDF = {
    feuilleDeRoute: feuilleDeRoute, ficheTechnique: ficheTechnique, synthese: synthese, rider: riderPdf, modeleRider: modeleRider,
    texte: texte, valeur: valeur, aValider: aValider, COL_PLATEAU: COL_PLATEAU, dernier: null,
    /** Bouton occupé pendant la préparation ; message d'erreur dans le toast du QG. */
    avecBouton: function (b, f) {
      if (b && b.disabled) return Promise.resolve();
      var avant = b ? b.textContent : '';
      if (b) { b.disabled = true; b.textContent = 'Préparation du PDF…'; }
      return Promise.resolve().then(f).then(function () {
        if (window.QG && window.QG.toast) window.QG.toast('PDF téléchargé');
      }, function (e) {
        if (window.QG && window.QG.toast) window.QG.toast((e && e.message && /Bibliothèque|Police|introuvable/.test(e.message)) ? e.message : 'PDF impossible pour l\'instant. Vérifiez votre connexion et réessayez.');
        if (window.console) console.warn(e);
      }).then(function () { if (b && b.isConnected) { b.disabled = false; b.textContent = avant; } });
    }
  };
})();
