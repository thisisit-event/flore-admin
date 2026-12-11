// FLORE QG · Marketing (admin complet) : bandeau du budget communication, lu dans le BP 2027 (qui fait foi, table
// budget_lignes, catégorie « Communication »), posé au-dessus du plan Meta du BP (assets/outils.js, règle bp2027@marketing).
(function () {
  'use strict';
  var api = window.FLORE_API;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var EUR = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
  var COURT = { L33: 'Publicité Meta', L34: 'Print', L35: 'Courriers', L56: 'Meta Verified' };
  function nom(l) { return COURT[l.code] || (l.donnees && l.donnees.nom) || String(l.poste || '').split(/ [:|·(]/)[0]; }

  async function bande(el) {
    if (!el) return;
    el.innerHTML = '<span class="mk-b-doux">Budget communication…</span>';
    var r = await api.client.from('budget_lignes').select('code,poste,pu_ht,q_objectif,deja,donnees,ordre').eq('categorie', 'Communication').order('ordre');
    if (r.error) { el.innerHTML = '<span class="mk-b-doux">Budget communication illisible.</span>'; return; }
    var L = r.data || [], tot = 0, dep = 0;
    L.forEach(function (l) { tot += Number(l.pu_ht || 0) * Number(l.q_objectif || 0); dep += Number(l.deja || 0); });
    el.innerHTML = '<div class="mk-b-total"><span>Budget communication HT</span><b>' + EUR.format(dep) + '</b><small>dépensés sur ' + EUR.format(tot) + ' · reste ' + EUR.format(tot - dep) + '</small></div>' +
      L.map(function (l) {
        var b = Number(l.pu_ht || 0) * Number(l.q_objectif || 0), d = Number(l.deja || 0), pct = b ? Math.min(100, Math.round(d / b * 100)) : 0;
        return '<div class="mk-b-ligne" title="' + esc(l.poste) + '"><span>' + esc(nom(l)) + '</span><i><em style="width:' + pct + '%"></em></i><small>' + EUR.format(d) + ' / ' + EUR.format(b) + '</small></div>';
      }).join('') + '<a class="mk-b-lien" href="#/compta/bp2027">BP 2027</a>';
  }
  window.QG_MARKETING = { bande: bande };
})();
