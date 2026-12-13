// FLORE 2027 · QG · Calculs du BP 2027, repris à l'identique de l'ancien outil (13/12/2026) pour garder les mêmes chiffres.
// Entrées : lignes de budget_lignes, budget_reel (emplacements payés), budget_etat (ventes, banque). Aucune donnée ici.
(function () {
  'use strict';
  // Les paramètres chiffrés (courbe de ventes, points de contrôle, ventes par tarif à l'ouverture, règles des plans de secours)
  // sont rangés en base dans budget_etat.parametres : aucun chiffre réel dans le dépôt.
  var MOIS_SAL = ['juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  var AUTRES = ['L05', 'L06', 'L07'], STANDS = { L10: 87 }, NEW_SPONSORS = ['L19', 'L21'], EXTRA = ['X3'];
  var DRIVEN = { L30: 1, L02: 1, L03: 1, L04: 1, L05: 1, L06: 1, L07: 1, L08: 1, L10: 1, L11: 1, L12: 1, L13: 1, L14: 1, L15: 1, L18: 1, L19: 1, L21: 1,
    L22: 1, L23: 1, L24: 1, L25: 1, L27: 1, L28: 1, L31: 1, L32: 1, L33: 1, L43: 1, L45: 1, L01: 1 };
  var eur = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });

  function lignesDe(brutes, reel) {
    var L = (brutes || []).slice().sort(function (a, b) { return a.ordre - b.ordre; }).map(function (l) {
      var d = l.donnees || {};
      return { id: l.code, bloc: l.bloc, categorie: l.categorie, poste: l.poste, nom: d.nom || l.poste, pu_ht: Number(l.pu_ht), tva: Number(l.tva),
        q_objectif: Number(l.q_objectif), deja: Number(l.deja), tva_2026: d.tva_2026 || 0, formule: d.formule || '', adulte: d.adulte || 0, source: l.source, ordre: l.ordre };
    });
    if (reel && reel.stands) L.forEach(function (l) { if (l.source === 'emplacements') l.q_objectif = Number(reel.stands.payes) || 0; });
    return L;
  }

  function creer(brutes, reel, etat) {
    var LIGNES = lignesDe(brutes, reel), byId = {};
    LIGNES.forEach(function (l) { byId[l.id] = l; });
    var E = etat || {}, PA = E.parametres || {};
    var CA_PTS = PA.ca_pts || [], PLAN_PTS = PA.plan_pts || [], SOLD = PA.sold || {}, L08P = PA.l08 || { min: 0, ref: 0 }, PL = PA.plans || {}, PM = PA.point_mort || {};
    AUTRES.concat(['L01', 'L02', 'L03', 'L04', 'L08', 'L09']).forEach(function (i) { SOLD[i] = Number(SOLD[i]) || 0; });
    var VENDUS_BASE = Number(E.vendus_base) || 0, VENDUS = Number(E.vendus) || VENDUS_BASE, CA_DEPUIS = Number(E.ca_depuis) || 0, BANQUE = Number(E.banque) || 0;
    var g = function (id, k) { return byId[id] ? byId[id][k] : 0; };
    var autresObj = AUTRES.reduce(function (a, i) { return a + (g(i, 'q_objectif') - SOLD[i]); }, 0);
    var standsObj = Object.keys(STANDS).reduce(function (a, i) { return a + g(i, 'q_objectif'); }, 0);
    var sponsorsObj = NEW_SPONSORS.reduce(function (a, i) { return a + g(i, 'q_objectif') * g(i, 'pu_ht'); }, 0);
    var artistesObj = g('L27', 'pu_ht') + g('L28', 'pu_ht');
    var DEF = { classique: 0, autres: autresObj, stands: standsObj, sponsors: 0, gut: true, tech: g('L25', 'q_objectif'), lieu: g('L24', 'pu_ht'), meta: g('L33', 'pu_ht'),
      artistes: artistesObj, oubli: 0, sal: g('L45', 'pu_ht'), tva26: false, afdiag: true, mixD: 50, mixG: 40, bar: false, ov: {} };
    var QB = g('L45', 'q_objectif');

    function compute(p) {
      var q = {}, pu = {};
      LIGNES.forEach(function (l) { q[l.id] = l.q_objectif; pu[l.id] = l.pu_ht; });
      var mD = Math.max(0, Number(p.mixD == null ? 50 : p.mixD)), mG = Math.max(0, Number(p.mixG == null ? 40 : p.mixG));
      var tot = Math.max(100, mD + mG), sD = mD / tot, sG = mG / tot, sC = 1 - sD - sG;
      q.L02 = SOLD.L02 + p.classique * sC; q.L03 = SOLD.L03 + p.classique * sD; q.L04 = SOLD.L04 + p.classique * sG;
      AUTRES.forEach(function (i) { q[i] = SOLD[i] + (g(i, 'q_objectif') - SOLD[i]) * (autresObj ? p.autres / autresObj : 0); });
      q.L08 = Math.max(L08P.min, Math.round(L08P.ref * (VENDUS_BASE + p.classique + p.autres) / Math.max(1, VENDUS_BASE + DEF.classique + DEF.autres)));
      q.L10 = Math.min(STANDS.L10, Math.max(0, Number(p.stands) || 0)); q.L11 = q.L12 = q.L13 = q.L14 = q.L15 = 0;
      q.L18 = p.gut ? 1 : 0; q.L20 = p.afdiag ? 1 : 0;
      var sf = sponsorsObj ? p.sponsors / sponsorsObj : 0;
      NEW_SPONSORS.forEach(function (i) { q[i] = g(i, 'q_objectif') * sf; });
      q.L25 = p.tech; pu.L24 = p.lieu; pu.L33 = p.meta;
      var k = artistesObj ? p.artistes / artistesObj : 0; pu.L27 = g('L27', 'pu_ht') * k; pu.L28 = g('L28', 'pu_ht') * k;
      pu.L45 = p.sal;
      var ov = p.ov || {};
      Object.keys(ov).forEach(function (id) { if (!DRIVEN[id] && byId[id]) { if (ov[id].q != null) q[id] = ov[id].q; if (ov[id].pu != null) pu[id] = ov[id].pu; } });
      var bill = LIGNES.filter(function (l) { return l.bloc === 'Recette' && l.categorie === 'Billetterie'; });
      var vis = bill.reduce(function (a, l) { return a + q[l.id]; }, 0);
      var adu = bill.filter(function (l) { return l.adulte === 1; }).reduce(function (a, l) { return a + q[l.id]; }, 0);
      var pay = bill.filter(function (l) { return l.pu_ht > 0; }).reduce(function (a, l) { return a + q[l.id]; }, 0);
      var billHT = bill.reduce(function (a, l) { return a + q[l.id] * pu[l.id]; }, 0);
      var barHT = 0;
      var rows = LIGNES.map(function (l) {
        var ht, qq = q[l.id], pp = pu[l.id];
        if (l.formule === 'visiteurs') { qq = vis; ht = vis * pp; }
        else if (l.formule === 'adultes') { qq = adu; ht = adu * pp; }
        else if (l.formule === 'weez') { qq = pay; ht = pay * pp; }
        else if (l.formule === 'cnm') { ht = 0.035 * billHT; qq = 1; pp = ht; }
        else if (l.formule === 'sacem') { ht = 0.088 * billHT; qq = 1; pp = ht; }
        else if (l.formule === 'bar') ht = null;
        else ht = qq * pp;
        if (l.categorie === 'Bar' && l.bloc === 'Recette') barHT += ht;
        return { id: l.id, l: l, q: qq, pu: pp, ht: ht, tvaRate: l.tva, deja: l.deja, tva26: l.tva_2026, recette: l.bloc === 'Recette', reserve: l.bloc === 'Réserve' };
      });
      rows.forEach(function (r) { if (r.l.formule === 'bar') { r.ht = 0.35 * barHT; r.q = 1; r.pu = r.ht; } });
      var barMarge = 0.65 * barHT;
      if (!p.bar) rows.forEach(function (r) { if (r.l.categorie === 'Bar') { r.ht = 0; r.q = 0; } });
      EXTRA.forEach(function (id) { var o = ov[id] || {}; var pp = o.pu || 0, qq = o.q == null ? 1 : o.q; rows.push({ id: id, l: { tva: 0.2, nom: 'Ligne en plus' }, q: qq, pu: pp, ht: pp * qq, tvaRate: 0.2, deja: 0, tva26: 0, recette: false, extra: true }); });
      var rec = 0, dep = 0, perd = 0, coll = 0, ded = 0, enc = 0, payer = 0, reserves = 0;
      rows.forEach(function (r) {
        r.tva = r.ht * r.tvaRate; r.ttc = r.ht + r.tva; r.reste = Math.max(r.ttc - r.deja, 0);
        if (r.reserve) { reserves += r.ht; r.perdue = 0; }
        else if (r.recette) { rec += r.ht; coll += r.tva; enc += r.reste; }
        else { var pe = p.tva26 ? 0 : r.tva26; r.perdue = pe; dep += r.ht; perd += pe; ded += r.tva - pe; payer += r.reste; }
      });
      var sal = QB * p.sal + (byId.L58 ? q.L58 * pu.L58 : 0);
      var res = rec - dep - perd, flore = res + sal;
      var is = res <= 0 ? 0 : 0.15 * Math.min(res, 42500) + 0.25 * Math.max(res - 42500, 0);
      var tvaNet = coll - ded;
      var cash = BANQUE + enc - payer - Math.max(tvaNet, 0) - is;
      var parBillet = (sC * g('L02', 'pu_ht') + sD * g('L03', 'pu_ht') + sG * g('L04', 'pu_ht')) * (1 - 0.035 - 0.088) - g('L32', 'pu_ht') + (p.bar ? (g('L22', 'pu_ht') + g('L23', 'pu_ht')) * 0.65 : 0);
      var objectif = res - is - reserves;
      var manque = objectif < 0 ? Math.ceil((reserves / 0.85 - res) / parBillet) : 0;
      return { rec: rec, dep: dep, perd: perd, flore: flore, res: res, is: is, coll: coll, ded: ded, tvaNet: tvaNet, cash: cash, manque: manque, pay: pay, rows: rows, enc: enc, payer: payer, sal: sal, reserves: reserves, objectif: objectif, barMarge: barMarge, barOn: !!p.bar };
    }
    function billetsNecessaires(st) {
      var f = function (c) { return compute(Object.assign({}, st, { classique: c })).objectif; };
      var lo = 0, hi = 15000;
      if (f(0) >= 0) return Number(st.autres);
      while (hi - lo > 1) { var m = (lo + hi) >> 1; if (f(m) >= 0) hi = m; else lo = m; }
      return hi + Number(st.autres);
    }
    function minimumGaranti(st) {
      var base = Object.assign({}, st, { sal: 0, bar: false, ov: Object.assign({}, st.ov || {}, { L44: { q: 0, pu: 0 }, R1: { q: 0, pu: 0 }, R2: { q: 0, pu: 0 }, L52: { q: 1, pu: (Number(PM.scenographie_ttc) || 0) / 1.2 } }) });
      var solve = function (bonus) {
        var f = function (c) { var r = compute(Object.assign({}, base, { classique: c })); var x = r.res + bonus; return x - (x > 0 ? 0.15 * Math.min(x, 42500) + 0.25 * Math.max(x - 42500, 0) : 0); };
        var lo = 0, hi = 12000;
        if (f(0) >= 0) return 0;
        while (hi - lo > 1) { var m = (lo + hi) >> 1; if (f(m) >= 0) hi = m; else lo = m; }
        return hi;
      };
      return { sans: solve(0) + Number(st.autres), bar: solve(Number(PM.bar_ttc) || 0) + Number(st.autres) };
    }
    function seuil(st, salMois, secours, env) {
      var o = Object.assign({}, st, { sal: Number(st.sal) * salMois / QB, ov: Object.assign({}, st.ov || {}, secours ? {} : { L44: { q: 0, pu: 0 } }, env ? {} : { R2: { q: 0, pu: 0 } }) });
      return VENDUS_BASE + billetsNecessaires(o);
    }
    function paliers(st) {
      var L = [{ n: seuil(st, 0, false, false), k: 'base', titre: 'Le festival est payé', txt: 'Dépenses du festival, socle de Morgan jusqu\'au 30/06 et impôt couverts : on ne perd pas d\'argent.' },
               { n: seuil(st, 0, true, false), k: 'secours', titre: 'Provision pour aléas', txt: 'Les imprévus (' + eur.format(g('L44', 'q_objectif') * g('L44', 'pu_ht')) + ') sont couverts.' }];
      for (var m = 1; m <= QB; m++) L.push({ n: seuil(st, m, true, false), k: 'sal', titre: 'Bonus de ' + MOIS_SAL[m - 1], txt: 'Le bonus de Morgan est payé jusqu\'en ' + MOIS_SAL[m - 1] + '.' });
      L.push({ n: seuil(st, QB, true, true), k: 'env', titre: 'Réserve de trésorerie', txt: 'Scénario cible : tout est payé et ' + eur.format(g('R2', 'q_objectif') * g('R2', 'pu_ht')) + ' restent pour lancer 2028.' });
      return L;
    }
    function caPlan(st, nMin, nObj) {
      var r = compute(st), ttc = 0, q = 0, deja = 0;
      r.rows.filter(function (x) { return /^L0[1-7]$/.test(x.id); }).forEach(function (x) { ttc += x.q * x.l.pu_ht * (1 + x.l.tva); q += x.q; deja += Number(x.l.deja) || 0; });
      var prix = (ttc - deja) / Math.max(1, q - VENDUS_BASE), pm = 0, po = 0;
      var L = CA_PTS.map(function (c) {
        var bm = (nMin - VENDUS_BASE) * c.part, bo = (nObj - VENDUS_BASE) * c.part;
        var o = { d: c.d, t: c.t, min: (bm - pm) * prix, obj: (bo - po) * prix, cmin: deja + bm * prix, cobj: deja + bo * prix, net: (bo - po) * (prix - 0.99) };
        pm = bm; po = bo; return o;
      });
      return { prix: prix, deja: deja, L: L };
    }
    function planMesures(pt, k, st) {
      var sal = Number(st.sal), M = pt.meta, m = [], eco = 0;
      var st2 = Object.assign({}, st, { ov: Object.assign({}, st.ov || {}) });
      var ovPu = function (id, delta) { var l = byId[id]; if (!l) return; var cur = st2.ov[id] && st2.ov[id].pu != null ? st2.ov[id].pu : l.pu_ht; st2.ov[id] = { q: l.q_objectif, pu: Math.max(0, cur + delta) }; };
      if (k === 'A') { m.push('Tout est maintenu : socle garanti, bonus visé, Meta comme prévu.'); m.push('On pousse : relance des inscrits, partenaires, presse.'); }
      if (k === 'B') { var e = sal * QB * (PL.B ? Number(PL.B.bonus) : 0.5); eco += e; st2.sal = (sal * QB - e) / QB; m.push('Bonus de juillet à décembre réduit de moitié (' + eur.format(e) + '), socle inchangé.'); m.push('Meta uniquement en campagnes de vente.'); }
      if (k === 'C' || k === 'D') {
        var e2 = sal * QB; eco += e2; st2.sal = 0; m.push('Bonus de juillet à décembre abandonné (' + eur.format(e2) + '), socle inchangé.');
        var R = PL[k] || {}, pm = Number(R.meta) || 0, em = Math.round(M * pm); eco += em; st2.meta = Number(st.meta) - em;
        m.push('Meta des mois restants réduit de ' + Math.round(pm * 100) + ' % (' + eur.format(em) + ').');
        if (pt.deco) { var es = Number(R.deco) || 0; eco += 2 * es; ovPu('L52', -es); ovPu('L34', -es); m.push('Scénographie et impression réduites de ' + eur.format(es) + ' HT chacune.'); }
        var er = Number(R.reserve) || 0; eco += er; ovPu('R2', -er); m.push('Réserve de trésorerie réduite de ' + eur.format(er) + '.');
      }
      if (k === 'D') { var et = Number((PL.D || {}).tech) || 0; eco += et; st2.tech = Number(st.tech) - et; m.push('Technique renégociée de ' + eur.format(et) + ' HT.'); m.push('Recherche active d\'un partenaire de dernière minute.'); }
      return { m: m, eco: eco, st: st2 };
    }
    function planDe(pt, ca, cp) {
      var x = cp.L[pt.idx], mid = (x.cmin + x.cobj) / 2;
      return { k: ca >= x.cobj ? 'A' : ca >= mid ? 'B' : ca >= x.cmin ? 'C' : 'D', x: x, mid: mid };
    }
    // Comme l'ancien outil : le plan de base vend juste ce qu'il faut pour le scénario cible
    DEF.classique = Math.max(0, billetsNecessaires(Object.assign({}, DEF, { ov: {} })) - Number(DEF.autres));
    function etatDe(sim) {
      var st = Object.assign({}, DEF, sim || {}); st.ov = Object.assign({}, (sim && sim.ov) || {}); return st;
    }
    function synthese(st) {
      var mini = minimumGaranti(st), besoin = billetsNecessaires(st);
      var caV = caPlan(st, VENDUS_BASE + mini.sans, VENDUS_BASE + besoin), fin = caV.L[caV.L.length - 1];
      var dejaV = caV.deja + CA_DEPUIS, vN = VENDUS - VENDUS_BASE;
      return { vendus: VENDUS, encaisse: dejaV, prix: caV.prix, plan: caV.L,
        pointMort: { reste: Math.max(0, fin.cmin - dejaV), billets: Math.max(0, mini.sans - vN), total: VENDUS_BASE + mini.sans, ca: fin.cmin, barBillets: Math.max(0, mini.bar - vN) },
        cible: { reste: Math.max(0, fin.cobj - dejaV), billets: Math.max(0, besoin - vN), total: VENDUS_BASE + besoin, ca: fin.cobj },
        paliers: paliers(st), r: compute(st) };
    }
    return { LIGNES: LIGNES, byId: byId, DEF: DEF, VENDUS_BASE: VENDUS_BASE, VENDUS: VENDUS, BANQUE: BANQUE, compute: compute, billetsNecessaires: billetsNecessaires,
      minimumGaranti: minimumGaranti, paliers: paliers, caPlan: caPlan, planMesures: planMesures, planDe: planDe, etatDe: etatDe, synthese: synthese,
      PLAN_PTS: PLAN_PTS, CA_PTS: CA_PTS, DRIVEN: DRIVEN, PM: PM };
  }
  window.FLORE_BUDGET_CALC = { creer: creer };
})();
