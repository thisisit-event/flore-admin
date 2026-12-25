// FLORE 2027 · QG · BP 2027 en écran natif (refonte du 13/12/2026, « ultra précis, facile et logique »).
// Quatre onglets au lieu de dix : Synthèse, Budget, Trésorerie, Simulateur. Les calculs viennent de assets/budget-calcul.js,
// repris à l'identique de l'ancien outil (mêmes chiffres au centime). Tout est lu et écrit en base :
// budget_lignes (lignes), budget_reel (emplacements payés), budget_etat (banque, ventes, simulateur partagé, journal),
// budget_operations (opérations bancaires). La base décide des droits ; l'écran ne protège rien. Aucune donnée ici.
(function () {
  'use strict';
  var api = window.FLORE_API, UI = window.FLORE_UI, CALC = window.FLORE_BUDGET_CALC;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function toast(m, t) { if (UI && UI.toast) UI.toast(m, { type: t }); }
  var eur = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
  var eur2 = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2 });
  var ent = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
  function e0(n) { return eur.format(Math.round(Number(n) || 0)); }
  function dCourte(s) { return s ? new Date(s + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : ''; }
  function dLongue(s) { return s ? new Date(s + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : ''; }
  function auj() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function joursAvant(s) { return Math.round((new Date(s + 'T12:00:00') - new Date(auj() + 'T12:00:00')) / 864e5); }
  function moi() { return (window.QG && window.QG.moi) || { admin: false, acces: [] }; }
  function peut(r, niv) { var m = moi(); return m.admin || (m.acces || []).some(function (a) { return a.rubrique === r && (niv !== 'ecriture' || a.niveau === 'ecriture'); }); }
  function ecriture() { return peut('compta', 'ecriture') && !moi().apercu; }
  // Simulateur verrouillé par défaut : ses réglages changent le plan de tout le comité (verdict, synthèse, trésorerie).
  // On le débloque d'un clic confirmé ; il se reverrouille en changeant d'onglet ou en rechargeant (Morgan, 20/12/2026).
  var simDebloque = false;
  function ecritureSim() { return ecriture() && simDebloque; }

  var V = { ouverte: false, vue: 'synthese', filtre: 'tout', q: '', opProjet: '', opQ: '', planPt: null, planCa: null, tout: false };
  var D = null, B = null, st = null, minuteur = null;

  async function lire() {
    var c = api.client;
    var r = await Promise.all([
      c.from('budget_lignes').select('*').order('ordre'),
      c.rpc('budget_reel'),
      c.from('budget_etat').select('*').maybeSingle(),
      c.from('budget_operations').select('*').order('le', { ascending: false }).limit(3000),
      c.from('partenaires').select('nom,slug,statut,echeances:donnees->echeances')
    ]);
    if (r[0].error) throw r[0].error;
    D = { lignes: r[0].data || [], reel: r[1].error ? null : r[1].data, etat: (r[2] && r[2].data) || {}, ops: r[3].error ? [] : (r[3].data || []), part: r[4].error ? [] : (r[4].data || []) };
    B = CALC.creer(D.lignes, D.reel, D.etat);
    st = B.etatDe(D.etat.simulateur);
    if (V.planPt == null) { var j = auj(); V.planPt = (B.PLAN_PTS.filter(function (p) { return p.d >= j; })[0] || B.PLAN_PTS[B.PLAN_PTS.length - 1]).d; }
  }

  // ================================================================== Synthèse
  function vueSynthese() {
    var S = B.synthese(st), r = S.r, E = D.etat, PL = S.paliers, vendus = S.vendus;
    var suiv = PL.filter(function (x) { return x.n > vendus; })[0], idx = PL.indexOf(suiv), depuis = idx > 0 ? PL[idx - 1].n : 0;
    var pct = suiv ? Math.max(3, Math.min(100, 100 * (vendus - depuis) / Math.max(1, suiv.n - depuis))) : 100;
    var ok = r.objectif >= 0;
    var h = '<section class="bp-verdict ' + (ok ? 'bp-ok' : 'bp-ko') + '"><div><small>Le verdict, selon le plan du simulateur</small><h2>' +
      (ok ? 'Le scénario cible passe : ' + e0(r.objectif) + ' de marge' : 'Il manque ' + e0(-r.objectif) + ' pour le scénario cible') + '</h2>' +
      '<p>Plan : ' + ent.format(Number(st.classique) + Number(st.autres)) + ' billets en plus d\'ici le 17 avril. Résultat avant impôt ' + e0(r.res) + ' HT, impôt ' + e0(r.is) + ', réserve ' + e0(r.reserves) + '.' +
      (r.barOn ? '' : ' Le bar n\'est pas compté : environ ' + e0(r.barMarge) + ' HT de marge en potentiel.') + '</p></div>' +
      '<button class="bp-btn" data-bp="vue" data-v="simulateur">Changer le plan</button></section>';
    h += '<section class="tbx-argent bp-kpis">' +
      '<div class="tbx-k tbx-k-nuit"><span class="tbx-k-l">Billets vendus</span><b>' + ent.format(vendus) + '</b><small>au ' + esc(dCourte(E.ventes_le)) + ' · ' + e0(S.encaisse) + ' TTC encaissés</small>' +
        (suiv ? '<span class="tbx-k-barre"><i style="width:' + pct.toFixed(1) + '%"></i></span><small class="tbx-k-pal">Prochain palier : <b>' + esc(suiv.titre) + '</b> · encore ' + ent.format(suiv.n - vendus) + '</small>' : '') + '</div>' +
      '<div class="tbx-k ' + (S.pointMort.reste > 0 ? 'tbx-k-orange' : 'tbx-k-vert') + '"><span class="tbx-k-l">Point mort</span><b>' + (S.pointMort.reste > 0 ? e0(S.pointMort.reste) : 'Atteint') + '</b>' +
        '<small>' + (S.pointMort.reste > 0 ? 'de billets TTC à vendre, soit ' + ent.format(S.pointMort.billets) + ' billets' : 'Le festival est payé') + '</small><small class="tbx-k-pal">Seuil : ' + ent.format(S.pointMort.total) + ' billets payants · ' + ent.format(S.pointMort.barBillets) + ' si le bar fait ' + e0(B.PM.bar_ttc) + '</small></div>' +
      '<div class="tbx-k"><span class="tbx-k-l">Scénario cible</span><b>' + (S.cible.reste > 0 ? e0(S.cible.reste) : 'Atteint') + '</b><small>' + (S.cible.reste > 0 ? 'encore, soit ' + ent.format(S.cible.billets) + ' billets' : 'Tout est payé, réserve comprise') + '</small><small class="tbx-k-pal">Seuil : ' + ent.format(S.cible.total) + ' billets · ' + e0(S.cible.ca) + ' TTC</small></div>' +
      '<div class="tbx-k tbx-k-lime"><span class="tbx-k-l">Prix moyen d\'un billet</span><b>' + eur2.format(S.prix) + '</b><small>TTC, pour les billets encore à vendre</small><small class="tbx-k-pal">Une fois tout réglé : <b>' + e0(r.cash) + '</b> en banque</small></div></section>';
    h += '<div class="bp-deux"><section class="bp-carte"><h3>Les paliers</h3><ol class="bp-paliers">' + PL.map(function (x, i) {
      var atteint = vendus >= x.n, ici = x === suiv;
      return '<li class="' + (atteint ? 'bp-p-ok' : ici ? 'bp-p-ici' : '') + '"><span class="bp-p-pt">' + (atteint ? '✓' : i + 1) + '</span><div><b>' + esc(x.titre) + '</b><small>' + esc(x.txt) + '</small></div>' +
        '<span class="bp-p-n"><b>' + ent.format(x.n) + '</b><small>' + (atteint ? 'atteint' : 'encore ' + ent.format(x.n - vendus)) + '</small></span></li>';
    }).join('') + '</ol></section>' +
      '<section class="bp-carte"><h3>Ventes de billets : réel et objectifs <small>chiffre d\'affaires cumulé TTC</small></h3>' + courbe(S) +
      '<p class="bp-leg"><span><i class="bp-l-obj"></i>Scénario cible</span><span><i class="bp-l-min"></i>Point mort</span><span><i class="bp-l-reel"></i>Encaissé au ' + esc(dCourte(E.ventes_le)) + '</span></p></section></div>';
    return h;
  }
  // La courbe est dessinée à la largeur réelle de sa carte : les lettres font toujours 12 px
  function ajusterCourbe() { var c = $('.bp-courbe'); if (!c) return; var w = Math.max(260, Math.round(c.getBoundingClientRect().width)); if (Math.abs(w - c.viewBox.baseVal.width) > 2) c.outerHTML = courbe(S0, w); }
  var S0 = null;
  function courbe(S, largeur) {
    S0 = S;
    var P = [{ d: '2026-12-05', cmin: S.plan[0].cmin - S.plan[0].min, cobj: S.plan[0].cobj - S.plan[0].obj }].concat(S.plan);
    var W = largeur || 640, H = Math.max(210, Math.min(300, Math.round(W * .47))), g = 46, t0 = +new Date('2026-12-05'), t1 = +new Date('2027-04-17'), max = Math.max(S.cible.ca, S.encaisse) * 1.05;
    var x = function (d) { return g + (W - g - 10) * (new Date(d) - t0) / (t1 - t0); }, y = function (v) { return H - 26 - (H - 40) * v / max; };
    var ligne = function (k) { return P.map(function (p, i) { return (i ? 'L' : 'M') + x(p.d).toFixed(1) + ' ' + y(p[k]).toFixed(1); }).join(' '); };
    var grad = [0, 0.25, 0.5, 0.75, 1].map(function (f) { var v = max * f; return '<line x1="' + g + '" x2="' + (W - 10) + '" y1="' + y(v) + '" y2="' + y(v) + '" class="bp-grille"/><text x="' + (g - 6) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + ent.format(Math.round(v / 1000)) + ' k</text>'; }).join('');
    var mois = ['2027-01-01', '2027-02-01', '2027-03-01', '2027-04-01'].map(function (d) { return '<text x="' + x(d) + '" y="' + (H - 6) + '" text-anchor="middle">' + new Date(d).toLocaleDateString('fr-FR', { month: 'short' }) + '</text>'; }).join('');
    var dv = D.etat.ventes_le || auj();
    return '<svg class="bp-courbe" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Ventes encaissées ' + e0(S.encaisse) + ', objectif point mort ' + e0(S.pointMort.ca) + ', scénario cible ' + e0(S.cible.ca) + '">' + grad + mois +
      '<path d="' + ligne('cobj') + '" class="bp-c-obj"/><path d="' + ligne('cmin') + '" class="bp-c-min"/>' +
      '<line x1="' + x(dv) + '" x2="' + x(dv) + '" y1="' + y(0) + '" y2="' + y(S.encaisse) + '" class="bp-c-trait"/><circle cx="' + x(dv) + '" cy="' + y(S.encaisse) + '" r="7" class="bp-c-reel"/>' +
      '<text x="' + (x(dv) + 12) + '" y="' + (y(S.encaisse) + 4) + '" class="bp-c-txt">' + e0(S.encaisse) + '</text></svg>';
  }

  // ================================================================== Budget : un seul tableau prévu, payé, reste
  function vueBudget() {
    var r = B.compute(st), q = V.q.toLowerCase();
    var R = r.rows.filter(function (x) { return !x.extra || x.ht; });
    var filtre = function (x) {
      if (V.filtre === 'recettes' && !x.recette) return false;
      if (V.filtre === 'depenses' && x.recette) return false;
      if (V.filtre === 'reste' && !(x.reste > 0.5)) return false;
      if (q && (String(x.l.nom || '') + ' ' + String(x.l.poste || '') + ' ' + x.id).toLowerCase().indexOf(q) < 0) return false;
      return true;
    };
    var h = '<section class="bp-totaux"><div class="bp-t bp-t-rec"><small>Recettes HT</small><b>' + e0(r.rec) + '</b><span>encore ' + e0(r.enc) + ' TTC à encaisser</span></div>' +
      '<div class="bp-t bp-t-dep"><small>Dépenses HT</small><b>' + e0(r.dep) + '</b><span>encore ' + e0(r.payer) + ' TTC à payer</span></div>' +
      '<div class="bp-t ' + (r.res >= 0 ? 'bp-t-ok' : 'bp-t-ko') + '"><small>Résultat avant impôt</small><b>' + e0(r.res) + '</b><span>dont socle et bonus de Morgan ' + e0(r.sal) + '</span></div>' +
      '<div class="bp-t"><small>Après impôt et réserve</small><b>' + e0(r.objectif) + '</b><span>impôt ' + e0(r.is) + ' · réserve ' + e0(r.reserves) + '</span></div></section>';
    h += '<div class="bp-barre"><div class="bp-puces">' + [['tout', 'Tout'], ['recettes', 'Recettes'], ['depenses', 'Dépenses'], ['reste', 'Reste à payer ou encaisser']].map(function (f) {
      return '<button data-bp="filtre" data-v="' + f[0] + '" aria-pressed="' + (V.filtre === f[0]) + '">' + f[1] + '</button>'; }).join('') + '</div>' +
      '<input type="search" class="bp-q" placeholder="Chercher un poste" value="' + esc(V.q) + '" aria-label="Chercher un poste"></div>';
    var blocs = [['Recette', 'Recettes'], ['Dépense FLORE', 'Dépenses du festival'], ['Structure asso', 'Structure de l\'association'], ['Réserve', 'Mis de côté']];
    h += '<div class="bp-table" role="table"><div class="bp-l bp-entete" role="row"><span>Poste</span><span>Prévu HT</span><span>TTC</span><span>Payé ou encaissé</span><span>Reste</span></div>';
    blocs.forEach(function (bl) {
      var L = R.filter(function (x) { return (x.l.bloc || (x.extra ? 'Dépense FLORE' : '')) === bl[0]; }).filter(filtre);
      if (!L.length) return;
      var cats = []; L.forEach(function (x) { var c = x.l.categorie || 'Autre'; if (cats.indexOf(c) < 0) cats.push(c); });
      var tot = L.reduce(function (s, x) { return s + (x.ht || 0); }, 0);
      h += '<div class="bp-l bp-bloc" role="row"><span>' + bl[1] + '</span><span>' + e0(tot) + '</span><span></span><span></span><span></span></div>';
      cats.forEach(function (c) {
        var C = L.filter(function (x) { return (x.l.categorie || 'Autre') === c; });
        var t = C.reduce(function (a, x) { return { ht: a.ht + (x.ht || 0), ttc: a.ttc + (x.ttc || 0), deja: a.deja + (x.deja || 0), reste: a.reste + (x.reste || 0) }; }, { ht: 0, ttc: 0, deja: 0, reste: 0 });
        var ouvert = V.tout || C.length <= 3 || V['cat-' + c] || q || V.filtre === 'reste';
        h += '<button class="bp-l bp-cat" role="row" data-bp="cat" data-v="' + esc(c) + '" aria-expanded="' + !!ouvert + '"><span>' + esc(c) + ' <small>' + C.length + '</small></span><span>' + e0(t.ht) + '</span><span>' + e0(t.ttc) + '</span><span>' + e0(t.deja) + '</span><span' + (t.reste > 0.5 ? ' class="bp-reste"' : '') + '>' + e0(t.reste) + '</span></button>';
        if (ouvert) C.forEach(function (x) {
          var p = x.ttc > 0 ? Math.min(100, 100 * x.deja / x.ttc) : 0;
          h += '<button class="bp-l bp-ligne" role="row" data-bp="ligne" data-v="' + x.id + '"><span><b>' + esc(x.l.nom || x.id) + '</b><small>' + x.id + (B.DRIVEN[x.id] ? ' · suit le simulateur' : '') + (x.l.formule ? ' · calculé' : '') + '</small></span>' +
            '<span>' + e0(x.ht) + '</span><span>' + e0(x.ttc) + '</span><span>' + e0(x.deja) + '<i class="bp-prog"><i style="width:' + p.toFixed(0) + '%"></i></i></span><span' + (x.reste > 0.5 ? ' class="bp-reste"' : '') + '>' + e0(x.reste) + '</span></button>';
        });
      });
    });
    h += '</div><p class="bp-note">Billetterie : « encaissé » est le chiffre vendu TTC à l\'ouverture du 05/12 ; les ventes depuis (' + e0(Number(D.etat.ca_depuis) || 0) + ' TTC) sont comptées dans la Synthèse. Les lignes « suit le simulateur » se règlent dans l\'onglet Simulateur. <button class="bp-lien" data-bp="tout">' + (V.tout ? 'Replier les catégories' : 'Tout déplier') + '</button></p>';
    return h;
  }
  function ficheLigne(code) {
    var l = D.lignes.filter(function (x) { return x.code === code; })[0]; if (!l) return;
    var r = B.compute(st).rows.filter(function (x) { return x.id === code; })[0] || {};
    var pilote = !!B.DRIVEN[code] || !!(l.donnees && l.donnees.formule), ec = ecriture();
    var el = document.createElement('div'); el.className = 'bp-fiche';
    el.innerHTML = '<p class="bp-f-poste">' + esc(l.poste) + '</p>' +
      '<dl class="bp-f-chiffres"><div><dt>Prévu HT</dt><dd>' + eur2.format(r.ht || 0) + '</dd></div><div><dt>TTC</dt><dd>' + eur2.format(r.ttc || 0) + '</dd></div><div><dt>' + (l.bloc === 'Recette' ? 'Encaissé' : 'Payé') + '</dt><dd>' + eur2.format(Number(l.deja) || 0) + '</dd></div><div><dt>Reste</dt><dd>' + eur2.format(r.reste || 0) + '</dd></div></dl>' +
      (pilote ? '<p class="bp-f-info">Le montant prévu de cette ligne est calculé ou suit le simulateur : il se règle dans l\'onglet Simulateur.</p>' : '') +
      (ec ? '<form class="bp-f-form">' + (pilote ? '' : '<label>Prix unitaire HT<input name="pu_ht" type="number" step="0.01" value="' + esc(l.pu_ht) + '"></label><label>Quantité<input name="q_objectif" type="number" step="0.01" value="' + esc(l.q_objectif) + '"></label>') +
        '<label>' + (l.bloc === 'Recette' ? 'Déjà encaissé' : 'Déjà payé') + (l.categorie === 'Billetterie' ? ' (TTC vendu)' : ' (TTC)') + '<input name="deja" type="number" step="0.01" value="' + esc(l.deja) + '"></label>' +
        '<div class="ui-actions"><button class="ui-btn ui-btn-principal">Enregistrer</button><button type="button" class="ui-btn" data-ui-p="fermer">Annuler</button></div></form>' : '<p class="bp-f-info">Lecture seule.</p>');
    UI.panneau.ouvrir({ titre: (l.donnees && l.donnees.nom) || l.poste, contenu: el });
    var f = el.querySelector('form'); if (!f) return;
    f.addEventListener('submit', async function (ev) {
      ev.preventDefault(); var b = f.querySelector('button'); b.disabled = true;
      var v = {}; ['pu_ht', 'q_objectif', 'deja'].forEach(function (k) { if (f[k] && f[k].value !== '') v[k] = Number(f[k].value); });
      if (Object.keys(v).some(function (k) { return !isFinite(v[k]); })) { b.disabled = false; return toast('Un nombre est attendu.', 'erreur'); }
      // Écriture conditionnelle : si quelqu'un a modifié la ligne depuis l'ouverture, rien n'est écrasé
      var qy = api.client.from('budget_lignes').update(v).eq('code', code); if (l.maj_le) qy = qy.eq('maj_le', l.maj_le);
      var res = await qy.select('code');
      if (res.error) { b.disabled = false; return toast('Enregistrement refusé.', 'erreur'); }
      if (!(res.data || []).length) { b.disabled = false; return toast('Rien n\'est enregistré : quelqu\'un a modifié cette fiche entre-temps (ou vos droits ne le permettent pas). Rechargez pour voir sa version, puis refaites votre modification.', 'erreur'); }
      toast('Ligne ' + code + ' enregistrée.', 'ok'); UI.panneau.fermer(); await recharger();
    });
  }

  // ================================================================== Trésorerie
  function entrees() {
    var L = [];
    D.part.forEach(function (p) {
      if (p.statut !== 'signe') return;
      (Array.isArray(p.echeances) ? p.echeances : []).forEach(function (e) {
        if (!e || e.fait === true || e.fait === 'true' || e.sens !== 'encaissement' || !(Number(e.montant_ht) > 0)) return;
        L.push({ d: e.date, qui: p.nom, quoi: e.quoi, m: Number(e.montant_ht), ht: true, lien: '#/partenaires/fiches/' + p.slug });
      });
    });
    if (D.etat.weez_le && joursAvant(D.etat.weez_le) >= 0) L.push({ d: D.etat.weez_le, qui: 'Weezevent', quoi: 'Versement de la billetterie', m: Number(D.etat.weez_montant) || 0, ht: false });
    return L.sort(function (a, b) { return a.d < b.d ? -1 : 1; });
  }
  function vueTresorerie() {
    var r = B.compute(st), E = D.etat, tva = Math.max(r.tvaNet, 0);
    var cas = [['En banque', B.BANQUE, 'au ' + dCourte(E.banque_le) + ', 3 comptes', 'bp-c-b'], ['À encaisser', r.enc, 'recettes encore attendues (TTC)', 'bp-c-plus'], ['À payer', -r.payer, 'dépenses encore dues (TTC)', 'bp-c-moins'],
      ['TVA à reverser', -tva, r.tvaNet < 0 ? 'l\'État rembourse ' + e0(-r.tvaNet) : 'collectée moins récupérable', 'bp-c-moins'], ['Impôt', -r.is, 'sur le résultat', 'bp-c-moins']];
    var max = Math.max.apply(null, cas.map(function (c) { return Math.abs(c[1]); }).concat([Math.abs(r.cash)]));
    var h = '<div class="bp-deux"><section class="bp-carte"><h3>D\'aujourd\'hui à la fin du festival <small>selon le plan du simulateur</small></h3><ul class="bp-cascade">' +
      cas.map(function (c) { return '<li class="' + c[3] + '"><span><b>' + c[0] + '</b><small>' + esc(c[2]) + '</small></span><i style="width:' + (100 * Math.abs(c[1]) / max).toFixed(1) + '%"></i><em>' + (c[1] > 0 && c[0] !== 'En banque' ? '+ ' : '') + e0(c[1]) + '</em></li>'; }).join('') +
      '<li class="bp-c-fin ' + (r.cash >= 0 ? '' : 'bp-c-neg') + '"><span><b>Une fois tout réglé</b><small>réserve de ' + e0(r.reserves) + ' comprise</small></span><i style="width:' + (100 * Math.abs(r.cash) / max).toFixed(1) + '%"></i><em>' + e0(r.cash) + '</em></li></ul></section>';
    var L = entrees();
    h += '<section class="bp-carte"><h3>Rentrées d\'argent prévues</h3>' + (L.length ? '<ul class="bp-entrees">' + L.map(function (x) {
      var n = joursAvant(x.d);
      return '<li class="' + (n < 0 ? 'bp-e-retard' : '') + '"><span class="bp-e-d"><b>' + esc(dCourte(x.d)) + '</b><small>' + (n < 0 ? 'en retard' : n === 0 ? 'aujourd\'hui' : 'dans ' + n + ' j') + '</small></span>' +
        '<span>' + (x.lien ? '<a href="' + x.lien + '">' + esc(x.qui) + '</a>' : esc(x.qui)) + '<small>' + esc(x.quoi || '') + '</small></span><b>' + e0(x.m) + (x.ht ? ' HT' : '') + '</b></li>';
    }).join('') + '</ul><p class="bp-note">Total attendu des partenaires : <b>' + e0(L.filter(function (x) { return x.ht; }).reduce(function (s, x) { return s + x.m; }, 0)) + ' HT</b>. Les dates viennent des fiches partenaires (échéances de contrat).</p>' : '<p class="bp-vide">Aucune rentrée datée.</p>') +
      (ecriture() ? '<button class="ui-btn ui-btn-marine ui-btn-petit" data-bp="etat">Mettre à jour banque et ventes</button>' : '') + '</section></div>';
    // Opérations bancaires
    var q = V.opQ.toLowerCase(), O = D.ops.filter(function (o) {
      if (V.opProjet && o.projet !== V.opProjet) return false;
      if (q && [o.libelle, o.poste, o.commentaire, o.compte].join(' ').toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    var somme = O.reduce(function (s, o) { return s + Number(o.montant); }, 0);
    h += '<section class="bp-carte bp-ops"><div class="bp-ops-t"><h3>Opérations bancaires <small>' + O.length + ' · ' + eur2.format(somme) + '</small></h3>' +
      '<div class="bp-puces">' + [['', 'Toutes'], ['FLORE', 'FLORE'], ['Association', 'Association'], ['Interne', 'Interne'], ['AINTERCOM', 'AINTERCOM']].map(function (p) {
        return '<button data-bp="projet" data-v="' + p[0] + '" aria-pressed="' + (V.opProjet === p[0]) + '">' + p[1] + '</button>'; }).join('') + '</div>' +
      '<input type="search" class="bp-opq" placeholder="Chercher une opération" value="' + esc(V.opQ) + '" aria-label="Chercher une opération">' +
      (ecriture() ? '<button class="ui-btn ui-btn-principal ui-btn-petit" data-bp="op-ajout">Ajouter une opération</button>' : '') + '</div>' +
      '<div class="bp-optable">' + O.slice(0, V.opTout ? 3000 : 60).map(function (o) {
        return '<div class="bp-op"><span class="bp-op-d">' + esc(dCourte(o.le)) + ' <small>' + String(o.le).slice(0, 4) + '</small></span><span><b>' + esc(o.libelle) + '</b><small>' + esc([o.compte, o.poste, o.commentaire].filter(Boolean).join(' · ')) + '</small></span>' +
          '<span class="bp-op-p bp-op-' + esc(o.projet) + '">' + esc(o.projet) + '</span><span class="bp-op-m' + (Number(o.montant) < 0 ? ' bp-neg' : ' bp-pos') + '">' + eur2.format(o.montant) + '</span>' +
          (ecriture() ? '<button class="bp-op-x" data-bp="op-suppr" data-v="' + o.id + '" aria-label="Supprimer l\'opération ' + esc(o.libelle) + '">×</button>' : '') + '</div>';
      }).join('') + '</div>' + (O.length > 60 && !V.opTout ? '<button class="bp-lien" data-bp="op-tout">Voir les ' + O.length + ' opérations</button>' : '') + '</section>';
    return h;
  }
  function ficheEtat() {
    var E = D.etat, el = document.createElement('div'); el.className = 'bp-fiche';
    var ch = [['banque', 'En banque, 3 comptes (€)', 'number', '0.01'], ['banque_le', 'Solde au', 'date'], ['vendus', 'Billets payants vendus', 'number', '1'], ['ventes_le', 'Ventes au', 'date'],
      ['ca_depuis', 'CA billetterie TTC depuis l\'ouverture du 05/12 (€)', 'number', '0.01'], ['weez_le', 'Prochain versement Weezevent le', 'date'], ['weez_montant', 'Montant du versement (€)', 'number', '0.01']];
    el.innerHTML = '<p class="bp-f-info">Ces chiffres viennent de Pennylane et du tableau de bord Weezevent. Ils mettent à jour le BP et le Tableau de bord.</p><form class="bp-f-form">' +
      ch.map(function (c) { return '<label>' + c[1] + '<input name="' + c[0] + '" type="' + c[2] + '"' + (c[3] ? ' step="' + c[3] + '"' : '') + ' value="' + esc(E[c[0]] == null ? '' : E[c[0]]) + '"></label>'; }).join('') +
      '<div class="ui-actions"><button class="ui-btn ui-btn-principal">Enregistrer</button><button type="button" class="ui-btn" data-ui-p="fermer">Annuler</button></div></form>';
    UI.panneau.ouvrir({ titre: 'Banque et ventes', contenu: el });
    var f = el.querySelector('form');
    f.addEventListener('submit', async function (ev) {
      ev.preventDefault(); var v = {};
      ch.forEach(function (c) { var x = f[c[0]].value; v[c[0]] = x === '' ? null : c[2] === 'number' ? Number(x) : x; });
      var r = await api.client.from('budget_etat').update(v).eq('id', true).select('id');
      if (r.error || !(r.data || []).length) return toast('Enregistrement refusé.', 'erreur');
      toast('Banque et ventes à jour.', 'ok'); UI.panneau.fermer(); await recharger();
    });
  }
  function ficheOp() {
    var el = document.createElement('div'); el.className = 'bp-fiche';
    var codes = D.lignes.map(function (l) { return '<option value="' + esc(l.code) + '">' + esc(l.code + ' · ' + ((l.donnees && l.donnees.nom) || l.poste).slice(0, 60)) + '</option>'; }).join('');
    el.innerHTML = '<form class="bp-f-form"><label>Date<input name="le" type="date" required value="' + auj() + '"></label><label>Compte<select name="compte"><option>Pennylane</option><option>Crédit Agricole</option><option>Qonto</option></select></label>' +
      '<label>Libellé<input name="libelle" maxlength="200" required></label><label>Montant (négatif pour une dépense)<input name="montant" type="number" step="0.01" required></label>' +
      '<label>Projet<select name="projet"><option>FLORE</option><option>Association</option><option>Interne</option><option>AINTERCOM</option></select></label>' +
      '<label>Ligne du BP<select name="ligne"><option value="">Aucune</option>' + codes + '</select></label><label>Poste<input name="poste" maxlength="200"></label><label>Commentaire<input name="commentaire" maxlength="1000"></label>' +
      '<div class="ui-actions"><button class="ui-btn ui-btn-principal">Ajouter</button><button type="button" class="ui-btn" data-ui-p="fermer">Annuler</button></div></form>';
    UI.panneau.ouvrir({ titre: 'Nouvelle opération', contenu: el });
    var f = el.querySelector('form');
    f.addEventListener('submit', async function (ev) {
      ev.preventDefault();
      var v = { le: f.le.value, compte: f.compte.value, libelle: f.libelle.value.trim(), montant: Number(f.montant.value), projet: f.projet.value, ligne: f.ligne.value || null, poste: f.poste.value.trim() || null, commentaire: f.commentaire.value.trim() || null };
      if (!v.libelle || !isFinite(v.montant)) return toast('Libellé et montant obligatoires.', 'erreur');
      var r = await api.client.from('budget_operations').insert(v).select('id');
      if (r.error) return toast('Ajout refusé.', 'erreur');
      toast('Opération ajoutée. Pensez à mettre le solde à jour.', 'ok'); UI.panneau.fermer(); await recharger();
    });
  }

  // ================================================================== Simulateur et plans de secours
  var CURSEURS = [
    ['Ce qui rentre', [['classique', 'Billets journée adultes à vendre', 0, 5000, 1, 'b'], ['mixD', 'Part de billets duo', 0, 100, 5, 'p'], ['mixG', 'Part de billets groupe de 4', 0, 100, 5, 'p'],
      ['autres', 'Autres billets (soirée, enfants)', 0, 2500, 50, 'b'], ['stands', 'Emplacements exposants payés', 0, 87, 1, 's'], ['sponsors', 'Nouveaux sponsors signés (HT)', 0, 40000, 1000, 'e']]],
    ['Ce qui sort', [['tech', 'Technique : son, lumière, structure', 15000, 36000, 500, 'e'], ['lieu', 'Contrat Ainterexpo (hors hall B)', 8000, 25000, 1, 'e'], ['meta', 'Budget pub Meta (total)', 9000, 35000, 1, 'e'],
      ['artistes', 'Artistes (total des cachets)', 2000, 40000, 500, 'e'], ['sal', 'Bonus de Morgan, juillet à décembre (coût par mois)', 0, 6500, 100, 'm']]]
  ];
  // Montants des contrats lus dans les lignes du BP (L20 AFDIAG, L18 Gutsense), jamais écrits ici
  function cases() {
    var m = function (id) { var l = B.byId[id]; return l ? ' (' + e0(l.pu_ht) + ' HT)' : ''; };
    return [['afdiag', 'AFDIAG signé' + m('L20')], ['gut', 'Gutsense signé' + m('L18') + ', neutre : paie l\'auditorium'], ['bar', 'Compter le bar dans le budget'], ['tva26', 'Récupérer la TVA 2026']];
  }
  function fmtC(k, v) { return k === 'b' ? ent.format(v) + ' billets' : k === 'p' ? v + ' %' : k === 's' ? ent.format(v) + ' emplacements' : k === 'm' ? e0(v) + ' / mois' : e0(v); }
  function resultatsSim() {
    var r = B.compute(st), nb = B.billetsNecessaires(st), mn = B.minimumGaranti(st).sans, prev = Number(st.classique) + Number(st.autres);
    return '<div class="bp-sim-r ' + (r.objectif >= 0 ? 'bp-ok' : 'bp-ko') + '"><small>Avec ce plan</small><b>' + (r.objectif >= 0 ? '+ ' + e0(r.objectif) : '− ' + e0(-r.objectif)) + '</b><span>' + (r.objectif >= 0 ? 'de marge sur le scénario cible' : 'manquent pour le scénario cible') + '</span></div>' +
      '<dl class="bp-sim-dl"><div><dt>Billets prévus</dt><dd>' + ent.format(prev) + '</dd></div><div><dt>Nécessaires (cible)</dt><dd>' + ent.format(nb) + '</dd></div><div><dt>Point mort</dt><dd>' + ent.format(mn) + '</dd></div>' +
      '<div><dt>Résultat avant impôt</dt><dd>' + e0(r.res) + '</dd></div><div><dt>Une fois tout réglé</dt><dd>' + e0(r.cash) + '</dd></div></dl>';
  }
  function vueSimulateur() {
    var ec = ecritureSim(), mod = JSON.stringify(D.etat.simulateur || {}) !== '{}';
    var h = (ecriture() ? (simDebloque
      ? '<div class="bp-verrou bp-verrou-ouvert" role="status"><p><b>Simulateur débloqué.</b> Chaque réglage change le plan de tout le comité : verdict, synthèse et trésorerie.</p><button class="bp-btn" data-bp="sim-verrou">Verrouiller</button></div>'
      : '<div class="bp-verrou" role="status"><p><b>Simulateur verrouillé.</b> Il règle le plan de tout le comité (verdict, synthèse, trésorerie), donc rien ne bouge par erreur.</p><button class="bp-btn bp-btn-fort" data-bp="sim-debloquer">Débloquer le simulateur</button></div>') : '') +
      '<div class="bp-sim"><div class="bp-sim-g">' + CURSEURS.map(function (g) {
      return '<section class="bp-carte"><h3>' + g[0] + '</h3>' + g[1].map(function (c) {
        var v = Number(st[c[0]]);
        return '<label class="bp-cur"><span><b>' + c[1] + '</b><output data-o="' + c[0] + '">' + fmtC(c[5], v) + '</output></span><input type="range" data-sim="' + c[0] + '" data-f="' + c[5] + '" min="' + c[2] + '" max="' + c[3] + '" step="' + c[4] + '" value="' + v + '"' + (ec ? '' : ' disabled') + '></label>';
      }).join('') + (g[0] === 'Ce qui rentre' ? cases().map(function (k) { return '<label class="bp-case"><input type="checkbox" data-simc="' + k[0] + '"' + (st[k[0]] ? ' checked' : '') + (ec ? '' : ' disabled') + '> ' + k[1] + '</label>'; }).join('') : '') + '</section>';
    }).join('') + '</div><aside class="bp-sim-a"><div class="bp-carte bp-sticky" id="bp-sim-res">' + resultatsSim() + '</div>' +
      (ec ? '<p class="bp-note">Réglages enregistrés pour tout le comité.' + (mod ? ' <button class="bp-lien" data-bp="sim-raz">Revenir au budget de base</button>' : '') + '</p>' : '<p class="bp-note">' + (ecriture() ? 'Verrouillé : débloquez pour changer le plan.' : 'Lecture seule.') + '</p>') + '</aside></div>';
    // Plans de secours
    var S = B.synthese(st), nMin = S.pointMort.total, nObj = S.cible.total, cp = B.caPlan(st, nMin, nObj);
    var pt = B.PLAN_PTS.filter(function (p) { return p.d === V.planPt; })[0] || B.PLAN_PTS[0], J = D.etat.journal || {};
    var ca = V.planCa != null ? V.planCa : (J['ca-' + pt.d] != null ? Number(J['ca-' + pt.d]) : null);
    var pd = ca != null ? B.planDe(pt, ca, cp) : null, x = cp.L[pt.idx], mid = (x.cmin + x.cobj) / 2;
    h += '<section class="bp-carte bp-plans"><h3>Plans de secours <small>au point du ' + dLongue(pt.d) + '</small></h3>' +
      '<div class="bp-plans-t"><div class="bp-puces">' + B.PLAN_PTS.map(function (p) { return '<button data-bp="plan-pt" data-v="' + p.d + '" aria-pressed="' + (p.d === pt.d) + '">' + dCourte(p.d) + '</button>'; }).join('') + '</div>' +
      '<label>CA billetterie TTC constaté ce jour-là<input type="number" class="bp-plan-ca" step="1" value="' + (ca == null ? '' : ca) + '" placeholder="ex. ' + Math.round(cp.deja) + '"' + (ec ? '' : ' disabled') + '></label>' +
      (pd ? '<span class="bp-plan-v bp-pl-' + pd.k + '">Plan ' + pd.k + '</span>' : '') + '</div>' +
      '<p class="bp-note">Au ' + dCourte(pt.d) + ' : plan A dès ' + e0(x.cobj) + ', plan B dès ' + e0(mid) + ', plan C dès ' + e0(x.cmin) + ', plan D en dessous. Encore décidable à cette date : ' + esc(pt.peut.charAt(0).toLowerCase() + pt.peut.slice(1)) + '.</p>' +
      '<div class="bp-plans-g">' + ['A', 'B', 'C', 'D'].map(function (k) {
        var pm = B.planMesures(pt, k, st), nb = B.billetsNecessaires(pm.st);
        return '<div class="bp-plan bp-pl-' + k + (pd && pd.k === k ? ' bp-plan-ici' : '') + '"><h4>Plan ' + k + ' <small>' + ({ A: 'Sur le scénario cible', B: 'Léger retard', C: 'Retard net', D: 'Sous le point mort' })[k] + '</small></h4><ul>' +
          pm.m.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul><p>' + (pm.eco ? 'Économies : <b>' + e0(pm.eco) + '</b> · ' : '') + 'cible à ' + ent.format(nb) + ' billets</p></div>';
      }).join('') + '</div>' +
      '<label class="bp-journal">Journal du point du ' + dCourte(pt.d) + '<textarea rows="3" data-journal="' + pt.d + '" placeholder="CA constaté, plan appliqué, décisions, validé par…"' + (ec ? '' : ' disabled') + '>' + esc(J[pt.d] || '') + '</textarea></label></section>';
    return h;
  }
  function sauverSim() {
    if (!ecritureSim()) return;
    clearTimeout(minuteur);
    minuteur = setTimeout(async function () {
      var o = {}; Object.keys(st).forEach(function (k) { if (k !== 'ov' && st[k] !== B.DEF[k]) o[k] = st[k]; });
      if (st.ov && Object.keys(st.ov).length) o.ov = st.ov;
      var r = await api.client.from('budget_etat').update({ simulateur: o }).eq('id', true).select('id');
      if (r.error) toast('Réglages non enregistrés.', 'erreur'); else D.etat.simulateur = o;
    }, 700);
  }
  var minJ = null;
  function sauverJournal(cle, val) {
    if (!ecritureSim()) return;
    clearTimeout(minJ);
    minJ = setTimeout(async function () {
      var J = Object.assign({}, D.etat.journal || {}); if (val === '' || val == null) delete J[cle]; else J[cle] = val;
      var r = await api.client.from('budget_etat').update({ journal: J }).eq('id', true).select('id');
      if (r.error) toast('Journal non enregistré.', 'erreur'); else D.etat.journal = J;
    }, 700);
  }

  // ================================================================== Rendu et événements
  var ONGLETS = [['synthese', 'Synthèse'], ['budget', 'Budget'], ['tresorerie', 'Trésorerie'], ['simulateur', 'Simulateur']];
  function rendre() {
    var z = $('#bp-vue'); if (!z || !D) return;
    var E = D.etat, y = window.scrollY;
    var h = '<header class="bp-tete"><div><h1>BP 2027</h1><p>Banque au ' + esc(dCourte(E.banque_le) || '?') + ' · ventes au ' + esc(dCourte(E.ventes_le) || '?') + ' · montants HT sauf mention</p></div>' +
      '<nav class="bp-onglets" role="tablist">' + ONGLETS.map(function (o) { return '<button role="tab" data-bp="vue" data-v="' + o[0] + '" aria-selected="' + (V.vue === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</nav></header>';
    h += V.vue === 'budget' ? vueBudget() : V.vue === 'tresorerie' ? vueTresorerie() : V.vue === 'simulateur' ? vueSimulateur() : vueSynthese();
    z.innerHTML = h; ajusterCourbe();
    window.scrollTo(0, y);
  }
  async function recharger() { try { await lire(); rendre(); } catch (e) { toast('Lecture impossible.', 'erreur'); } }

  function clic(ev) {
    var b = ev.target.closest('[data-bp]'); if (!b || !V.ouverte || !b.closest('#bp-vue')) return;
    var a = b.dataset.bp, v = b.dataset.v;
    if (a === 'vue') { if (v !== 'simulateur') simDebloque = false; V.vue = v; rendre(); window.scrollTo(0, 0); return; }
    if (a === 'sim-debloquer') {
      UI.confirmer(b, { texte: 'Débloquer le simulateur ? Chaque réglage changera le plan de tout le comité (verdict, synthèse, trésorerie).', ok: 'Débloquer' }).then(function (ok) { if (ok) { simDebloque = true; rendre(); } });
      return;
    }
    if (a === 'sim-verrou') { simDebloque = false; rendre(); return; }
    if (a === 'filtre') { V.filtre = v; return rendre(); }
    if (a === 'tout') { V.tout = !V.tout; return rendre(); }
    if (a === 'cat') { V['cat-' + v] = b.getAttribute('aria-expanded') !== 'true'; return rendre(); }
    if (a === 'ligne') return ficheLigne(v);
    if (a === 'projet') { V.opProjet = v; return rendre(); }
    if (a === 'op-tout') { V.opTout = true; return rendre(); }
    if (a === 'op-ajout') return ficheOp();
    if (a === 'etat') return ficheEtat();
    if (a === 'op-suppr') {
      var o = D.ops.filter(function (x) { return x.id === v; })[0]; if (!o) return;
      UI.confirmer(b, { texte: 'Supprimer « ' + o.libelle + ' » (' + eur2.format(o.montant) + ') ?', danger: true, ok: 'Supprimer' }).then(async function (ok) {
        if (!ok) return; var r = await api.client.from('budget_operations').delete().eq('id', v).select('id');
        if (r.error || !(r.data || []).length) return toast('Suppression refusée.', 'erreur'); toast('Opération supprimée.', 'ok'); recharger();
      });
      return;
    }
    if (a === 'plan-pt') { V.planPt = v; V.planCa = null; return rendre(); }
    if (a === 'sim-raz') {
      UI.confirmer(b, { texte: 'Revenir au budget de base pour tout le comité ?', ok: 'Revenir' }).then(function (ok) { if (!ok) return; st = B.etatDe({}); sauverSim(); D.etat.simulateur = {}; rendre(); });
    }
  }
  function saisie(ev) {
    if (!V.ouverte || !ev.target.closest || !ev.target.closest('#bp-vue')) return;
    var t = ev.target;
    if (t.matches('.bp-q')) { clearTimeout(t._m); t._m = setTimeout(function () { V.q = t.value; rendre(); var n = $('#bp-vue .bp-q'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 200); return; }
    if (t.matches('.bp-opq')) { clearTimeout(t._m); t._m = setTimeout(function () { V.opQ = t.value; rendre(); var n = $('#bp-vue .bp-opq'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 200); return; }
    if (t.matches('[data-sim]')) {
      st[t.dataset.sim] = Number(t.value);
      var o = $('#bp-vue output[data-o="' + t.dataset.sim + '"]'); if (o) o.textContent = fmtC(t.dataset.f, Number(t.value));
      var r = $('#bp-sim-res'); if (r) r.innerHTML = resultatsSim();
      if (ev.type === 'change') { sauverSim(); rendre(); }
      return;
    }
    if (t.matches('[data-simc]') && ev.type === 'change') { st[t.dataset.simc] = t.checked; sauverSim(); return rendre(); }
    if (t.matches('.bp-plan-ca') && ev.type === 'change') { V.planCa = t.value === '' ? null : Number(t.value); sauverJournal('ca-' + V.planPt, t.value === '' ? null : Number(t.value)); return rendre(); }
    if (t.matches('[data-journal]') && ev.type === 'input') sauverJournal(t.dataset.journal, t.value);
  }
  var lie = false;
  async function ouvrir(conteneur) {
    V.ouverte = true;
    if (!lie) { lie = true; document.addEventListener('click', clic); document.addEventListener('input', saisie); document.addEventListener('change', saisie); }
    conteneur.innerHTML = '<div id="bp-vue" class="bp-vue"></div>'; window.removeEventListener('resize', ajusterCourbe); window.addEventListener('resize', ajusterCourbe);
    var z = $('#bp-vue');
    if (D) rendre(); else if (UI && UI.squelette) UI.squelette(z, 5);
    try { await lire(); if (V.ouverte) rendre(); }
    catch (e) { if (UI && UI.erreurBloc) UI.erreurBloc(z, { texte: 'Impossible de lire le BP.', reessayer: function () { ouvrir(conteneur); } }); }
  }
  // Pour le Tableau de bord : la synthèse sans ouvrir l'écran
  async function synthese() {
    var c = api.client;
    var r = await Promise.all([c.from('budget_lignes').select('*').order('ordre'), c.rpc('budget_reel'), c.from('budget_etat').select('*').maybeSingle()]);
    if (r[0].error || !r[2] || r[2].error || !r[2].data) return null;
    var b = CALC.creer(r[0].data || [], r[1].error ? null : r[1].data, r[2].data), s = b.synthese(b.etatDe(r[2].data.simulateur)), E = r[2].data;
    return { vendus: s.vendus, majVentes: E.ventes_le ? dCourte(E.ventes_le) : '', banque: Number(E.banque) || 0, banqueLe: E.banque_le, encaisse: s.encaisse,
      weez: E.weez_le ? { d: E.weez_le, montant: Number(E.weez_montant) || 0 } : null, pointMort: s.pointMort, cible: s.cible, paliers: s.paliers.map(function (x) { return { n: x.n, titre: x.titre }; }) };
  }
  window.QG_BUDGET = {
    ouvrir: ouvrir, synthese: synthese,
    quitter: function () { V.ouverte = false; },
    visible: function () { return peut('compta'); },
    reinitialiser: function () { V.ouverte = false; D = null; B = null; st = null; }
  };
})();
