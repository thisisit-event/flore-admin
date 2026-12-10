// FLORE 2027 · QG · Tableau de bord (vue native) : tout ce qui compte, lu dans le socle commun.
// Aucun chiffre à lui : stands depuis les emplacements, partenaires depuis leurs fiches, artistes depuis leurs coûts,
// le budget de référence reste le BP 2027 (onglet Compta). La base décide de ce que chacun voit.
(function () {
  'use strict';
  var api = window.FLORE_API, MD = window.FLORE_MD;
  var esc = MD.echapper;
  var $ = function (s) { return document.querySelector(s); };
  var vue = { ouverte: false, desabonner: [] };
  var fmt = function (n) { return new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(Number(n || 0)); };
  var JOUR_J = new Date('2027-04-17T09:00:00+02:00');

  function moi() { return (window.QG && window.QG.moi) || { admin: false, acces: [] }; }
  function peut(r) { var m = moi(); return m.admin || (m.acces || []).some(function (a) { return a.rubrique === r; }); }
  function visible() { return peut('tableau') || peut('compta'); }

  async function lire() {
    var c = api.client, mois = new Date().toISOString().slice(0, 7);
    var r = await Promise.all([
      c.rpc('budget_reel'),
      peut('exposants') ? c.from('exposants').select('etape,facture_ticket,acces_ouvert') : Promise.resolve({ data: null }),
      c.from('livrables').select('libelle,statut,mois,partenaire_id').neq('statut', 'fait').neq('statut', 'sans_objet').lte('mois', mois).order('mois'),
      c.from('partenaires').select('id,nom,slug,couleur'),
      // Équipes : seulement les postes et les équipes (aucune donnée personnelle des profils)
      peut('equipes') ? c.from('outils_docs').select('chemin,doc_id,donnees').eq('outil', 'equipes').in('chemin', ['postes', 'equipes']) : Promise.resolve({ data: null })
    ]);
    return { reel: r[0].error ? null : r[0].data, expo: r[1].data, liv: r[2].error ? [] : r[2].data, part: r[3].error ? [] : r[3].data, eq: r[4].error ? null : r[4].data };
  }

  function cellule(chiffre, texte, alerte) {
    return '<div class="cpt' + (alerte ? ' alerte' : '') + '"><b class="chiffre">' + chiffre + '</b><span>' + texte + '</span></div>';
  }
  function rendre(D) {
    var z = $('#tb-vue'); if (!z) return;
    var j = Math.ceil((JOUR_J - new Date()) / 86400000);
    var h = '<div class="titre-vue"><h1>Aujourd\'hui</h1><p>J-' + j + ' · samedi 17 avril 2027 · tout est lu dans la base, en direct</p></div>';
    var R = D.reel;
    if (R) {
      var s = R.stands || {}, p = R.partenaires || {}, a = R.artistes || {};
      h += '<div class="bloc"><h3>Stands <small>depuis les emplacements du plan, comptés au BP une fois payés</small></h3><div class="compteurs">' +
        cellule(fmt(s.total), 'emplacements exposants') + cellule(fmt(s.libres), 'libres') + cellule(fmt(s.en_option), 'en option') +
        cellule(fmt(s.attribues), 'attribués') + cellule(fmt(s.payes), 'payés') + cellule(fmt(s.montant_paye_ht) + ' €', 'encaissé HT') + '</div></div>';
      h += '<div class="bloc"><h3>Partenaires <small>depuis les fiches, le montant alimente le BP</small></h3><div class="compteurs">' +
        cellule(fmt(p.signes), 'signés') + cellule(fmt(p.montant_signe_ht) + ' €', 'signé HT') +
        cellule(fmt(p.en_cours), 'en cours', p.en_cours > 0) + cellule(fmt(p.montant_en_cours_ht) + ' €', 'en cours HT, non compté') + '</div></div>';
      h += '<div class="bloc"><h3>Artistes <small>depuis les coûts confirmés</small></h3><div class="compteurs">' +
        cellule(fmt(a.confirmes), 'confirmés') + cellule(fmt(a.cout_compte_ht) + ' €', 'coûts comptés HT') +
        cellule(fmt(a.reserve_ht) + ' €', 'réserve HT') + cellule(fmt(a.a_chiffrer), 'lignes à chiffrer', a.a_chiffrer > 0) + '</div></div>';
    }
    if (D.expo) {
      var e = D.expo, n = function (f) { return e.filter(f).length; };
      h += '<div class="bloc"><h3>Exposants</h3><div class="compteurs">' +
        cellule(fmt(n(function (x) { return x.etape === 'prospect'; })), 'prospects') +
        cellule(fmt(n(function (x) { return ['appele', 'devis_envoye'].indexOf(x.etape) >= 0; })), 'en contact') +
        cellule(fmt(n(function (x) { return x.etape === 'fiche_recue'; })), 'fiches reçues') +
        cellule(fmt(n(function (x) { return x.acces_ouvert; })), 'accès ouverts') +
        cellule(fmt(n(function (x) { return x.facture_ticket === 'payee'; })), 'tickets payés') + '</div>' +
        '<p class="tb-lien"><a class="lien" href="#/exposants">Ouvrir les exposants →</a></p></div>';
    }
    if (D.eq && D.eq.length) {
      var postes = D.eq.filter(function (d) { return d.chemin === 'postes'; }).map(function (d) { return d.donnees || {}; });
      var equipes = D.eq.filter(function (d) { return d.chemin === 'equipes'; }).map(function (d) { return d.donnees || {}; });
      var besoin = 0, pris = 0, clesVides = 0;
      postes.forEach(function (q) {
        var b = Number(q.besoin) || 0, n = Math.min((q.profilIds || []).length, b);
        besoin += b; pris += n; if (q.cle && n < b) clesVides++;
      });
      var sansResp = equipes.filter(function (t) { return !t.responsableId; }).length;
      h += '<div class="bloc"><h3>Équipes <small>depuis l\'outil Équipes</small></h3><div class="compteurs">' +
        cellule(fmt(equipes.length), 'équipes') + cellule(fmt(sansResp), 'sans responsable', sansResp > 0) +
        cellule(fmt(postes.length), 'postes') + cellule(fmt(pris) + ' / ' + fmt(besoin), 'personnes placées') +
        cellule(fmt(clesVides), 'postes clés incomplets', clesVides > 0) + '</div>' +
        '<p class="tb-lien"><a class="lien" href="#/equipes/equipes">Ouvrir les équipes →</a></p></div>';
    }
    var noms = {}; (D.part || []).forEach(function (p) { noms[p.id] = p; });
    if (D.liv.length) {
      h += '<div class="bloc"><h3>Livrables partenaires en retard ou du mois <small>' + D.liv.length + '</small></h3><div class="tb"><table><tbody>' +
        D.liv.slice(0, 12).map(function (l) {
          var p = noms[l.partenaire_id] || {};
          return '<tr class="cl" data-tb-lien="#/partenaires/fiches/' + esc(p.slug || '') + '"><td><span class="part-nom"><i class="part-pt" style="background:' + esc(p.couleur || '#163657') + '"></i>' + esc(p.nom || '') + '</span></td><td>' + esc(l.libelle) + '</td><td class="doux">' +
            esc(new Date(l.mois + '-01').toLocaleDateString('fr-FR', { month: 'long' })) + '</td></tr>';
        }).join('') + '</tbody></table></div></div>';
    }
    h += '<p class="tb-lien doux">Le budget de référence est le BP 2027 (onglet Compta) : il lit les mêmes lignes.</p>';
    z.innerHTML = h;
  }
  async function actualiser() { try { var D = await lire(); if (vue.ouverte) rendre(D); } catch (e) { var z = $('#tb-vue'); if (z) z.innerHTML = '<div class="vide">Lecture impossible pour l\'instant.</div>'; } }

  document.addEventListener('click', function (ev) {
    if (!vue.ouverte) return;
    var t = ev.target.closest('[data-tb-lien]'); if (t) location.hash = t.getAttribute('data-tb-lien');
  });

  async function ouvrirVue(conteneur) {
    vue.ouverte = true;
    conteneur.innerHTML = '<div id="tb-vue"><div class="chargement">Chargement…</div></div>';
    await actualiser();
    var c = api.client, m = null;
    var relire = function () { clearTimeout(m); m = setTimeout(actualiser, 600); };
    ['emplacements', 'partenaires', 'livrables', 'artistes_couts', 'exposants', 'outils_docs'].forEach(function (t) {
      var f = { event: '*', schema: 'public', table: t }; if (t === 'outils_docs') f.filter = 'outil=eq.equipes';
      var ch = c.channel('qg-tb-' + t + '-' + Math.random().toString(36).slice(2)).on('postgres_changes', f, relire).subscribe();
      vue.desabonner.push(function () { try { c.removeChannel(ch); } catch (e) { /* déjà fermé */ } });
    });
  }
  function fermerVue() { vue.ouverte = false; vue.desabonner.forEach(function (d) { d(); }); vue.desabonner = []; }
  window.QG_TABLEAU = { ouvrir: ouvrirVue, quitter: fermerVue, visible: visible };
})();
