// FLORE QG · Marketing (admin complet) : le budget communication lu dans le BP 2027 (qui fait foi, table budget_lignes,
// catégorie « Communication »), et les raccourcis vers les outils (Brevo, Meta, Web3Forms) dans la barre du haut.
(function () {
  'use strict';
  var api = window.FLORE_API, UI = window.FLORE_UI;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var EUR = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
  var V = { ouverte: false, lignes: null };

  async function lire() {
    var r = await api.client.from('budget_lignes').select('code,categorie,poste,pu_ht,q_objectif,deja,donnees,ordre').eq('categorie', 'Communication').order('ordre');
    if (r.error) throw r.error;
    V.lignes = r.data || [];
  }
  function nom(l) { return (l.donnees && l.donnees.nom) || String(l.poste || '').split(/ [:|·(]/)[0]; }

  function rendre() {
    var z = document.getElementById('mk-vue'); if (!z) return;
    var L = V.lignes || [], tot = 0, dep = 0;
    L.forEach(function (l) { tot += Number(l.pu_ht || 0) * Number(l.q_objectif || 0); dep += Number(l.deja || 0); });
    var h = '<div class="titre-vue"><h1>Marketing</h1></div>' +
      '<div class="mk-chiffres"><div><span>Budget communication HT</span><b>' + EUR.format(tot) + '</b></div>' +
      '<div><span>Déjà dépensé</span><b>' + EUR.format(dep) + '</b></div><div><span>Reste</span><b>' + EUR.format(tot - dep) + '</b></div></div>' +
      '<p class="mk-aide">Chiffres lus dans le BP 2027, qui fait foi. Le plan mois par mois de la publicité Meta : <a href="#/marketing/bp2027">Budget et campagnes Meta</a> (le même que dans Compta, BP 2027).</p>' +
      '<div class="mk-liste">';
    L.forEach(function (l) {
      var b = Number(l.pu_ht || 0) * Number(l.q_objectif || 0), d = Number(l.deja || 0), pct = b ? Math.min(100, Math.round(d / b * 100)) : 0;
      h += '<article class="mk-ligne"><div class="mk-tete"><b>' + esc(nom(l)) + '</b><span class="mk-code">' + esc(l.code) + '</span></div>' +
        '<div class="mk-barre"><span style="width:' + pct + '%"></span></div>' +
        '<div class="mk-montants"><span>' + EUR.format(d) + ' dépensés sur ' + EUR.format(b) + '</span><span>reste ' + EUR.format(b - d) + '</span></div></article>';
    });
    h += '</div><p><a class="ui-btn" href="#/compta/bp2027">Ouvrir le BP 2027</a></p>';
    z.innerHTML = h;
  }

  async function ouvrir() {
    V.ouverte = true; window.scrollTo(0, 0);
    document.getElementById('vue').innerHTML = '<div id="mk-vue" class="mk-vue"></div>';
    var z = document.getElementById('mk-vue');
    if (V.lignes) { rendre(); } else if (UI && UI.squelette) UI.squelette(z, 4);
    try { await lire(); } catch (e) {
      if (UI && UI.erreurBloc) UI.erreurBloc(z, { texte: 'Impossible de lire le BP.', reessayer: ouvrir }); return;
    }
    if (V.ouverte) rendre();
  }
  window.QG_MARKETING = { visible: function () { return true; }, ouvrir: ouvrir, quitter: function () { V.ouverte = false; }, reinitialiser: function () { V.ouverte = false; V.lignes = null; } };
})();
