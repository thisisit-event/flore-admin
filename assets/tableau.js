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

  function jourLocal(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function dans30() { var d = new Date(); d.setDate(d.getDate() + 30); return jourLocal(d); }
  function joursAvant(s) { var p = String(s).split('-'), a = new Date(); a.setHours(0, 0, 0, 0); return Math.round((new Date(+p[0], +p[1] - 1, +p[2]) - a) / 864e5); }
  function moi() { return (window.QG && window.QG.moi) || { admin: false, acces: [] }; }
  function peut(r) { var m = moi(); return m.admin || (m.acces || []).some(function (a) { return a.rubrique === r; }); }
  function visible() { return peut('tableau') || peut('compta'); }

  async function lire() {
    var c = api.client, mois = new Date().toISOString().slice(0, 7);
    var r = await Promise.all([
      c.rpc('budget_reel'),
      peut('exposants') ? c.from('exposants').select('etape,facture_ticket,acces_ouvert,type_contact') : Promise.resolve({ data: null }),
      c.from('livrables').select('libelle,statut,mois,partenaire_id').neq('statut', 'fait').neq('statut', 'sans_objet').lte('mois', mois).order('mois'),
      c.from('partenaires').select('id,nom,slug,couleur'),
      // Équipes : seulement les postes et les équipes (aucune donnée personnelle des profils)
      peut('equipes') ? c.from('outils_docs').select('chemin,doc_id,donnees').eq('outil', 'equipes').in('chemin', ['postes', 'equipes']) : Promise.resolve({ data: null }),
      // Messages des exposants pas encore traités (même compte que la pastille de l'onglet Exposants)
      peut('exposants') ? c.from('demandes').select('id').neq('statut', 'repondue') : Promise.resolve({ data: null }),
      // Association : démarches ouvertes et documents dont l'échéance tombe dans les 30 jours (ou est dépassée)
      peut('association') ? c.from('association_demarches').select('titre,organisme,echeance,statut').in('statut', ['a_faire', 'en_cours']).not('echeance', 'is', null).lte('echeance', dans30()) : Promise.resolve({ data: [] }),
      peut('association') ? c.from('association_docs').select('titre,categorie,echeance,statut').neq('statut', 'archive').not('echeance', 'is', null).lte('echeance', dans30()) : Promise.resolve({ data: [] }),
      // Les trois dates des exposants (paiement, options figées, fiche figée)
      peut('exposants') ? c.from('parametres').select('date_paiement_emplacement,date_options_figees,date_fiche_figee').eq('id', true).maybeSingle() : Promise.resolve({ data: null })
    ]);
    var asso = (r[6].error ? [] : r[6].data || []).map(function (x) { return { type: 'Démarche', titre: x.titre, sous: x.organisme, echeance: x.echeance }; })
      .concat((r[7].error ? [] : r[7].data || []).map(function (x) { return { type: 'Document', titre: x.titre, sous: '', echeance: x.echeance }; }))
      .sort(function (a, b) { return a.echeance < b.echeance ? -1 : a.echeance > b.echeance ? 1 : 0; });
    return { reel: r[0].error ? null : r[0].data, expo: r[1].data, liv: r[2].error ? [] : r[2].data, part: r[3].error ? [] : r[3].data, eq: r[4].error ? null : r[4].data,
      messages: r[5].error || !r[5].data ? null : r[5].data.length, asso: asso, dates: r[8].error ? null : r[8].data };
  }

  // ---------------------------------------------------------------- Briques d'affichage
  var CHEV = '<svg viewBox="0 0 6 10" width="6" height="10" aria-hidden="true"><path d="M1 1l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>';
  function euros(n) { return fmt(n) + ' €'; }
  // Chiffre clé (bandeau du haut) : cliquable vers sa rubrique quand la personne y a accès
  function cle(lib, valeur, sous, lien, alerte) {
    var tag = lien ? 'a' : 'div';
    return '<' + tag + ' class="tb-cle' + (alerte ? ' alerte' : '') + '"' + (lien ? ' href="' + lien + '"' : '') + '>' +
      '<span class="tb-cle-lib">' + lib + '</span><b class="tb-cle-val">' + valeur + '</b>' +
      (sous ? '<span class="tb-cle-sous">' + sous + '</span>' : '') + '</' + tag + '>';
  }
  function carte(titre, sousTitre, lien, voir, corps, classe) {
    return '<section class="tb-carte' + (classe ? ' ' + classe : '') + '">' +
      '<header class="tb-carte-tete"><div><h2>' + titre + '</h2>' + (sousTitre ? '<p>' + sousTitre + '</p>' : '') + '</div>' +
      (lien ? '<a class="tb-voir" href="' + lien + '" aria-label="' + esc(voir) + '">Voir ' + CHEV + '</a>' : '') + '</header>' +
      '<div class="tb-carte-corps">' + corps + '</div></section>';
  }
  function lignes(L) {
    return '<dl class="tb-lignes">' + L.map(function (l) {
      return '<div class="tb-l' + (l[2] ? ' alerte' : '') + '"><dt>' + l[0] + '</dt><dd>' + l[1] + '</dd></div>';
    }).join('') + '</dl>';
  }
  // Barre de répartition : [[valeur, couleur, libellé], …] sur un total
  function barre(parts, total) {
    if (!(total > 0)) return '';
    return '<div class="tb-barre" role="img" aria-label="' + esc(parts.map(function (p) { return fmt(p[0]) + ' ' + p[2]; }).join(', ')) + '">' +
      parts.map(function (p) { var w = Math.max(0, Math.min(100, 100 * (Number(p[0]) || 0) / total)); return w ? '<i style="width:' + w.toFixed(2) + '%;background:' + p[1] + '"></i>' : ''; }).join('') + '</div>' +
      '<p class="tb-legende">' + parts.map(function (p) { return '<span><i style="background:' + p[1] + '"></i>' + fmt(p[0]) + ' ' + p[2] + '</span>'; }).join('') + '</p>';
  }

  function rendre(D) {
    var z = $('#tb-vue'); if (!z) return;
    var j = Math.ceil((JOUR_J - new Date()) / 86400000);
    var moisCourant = new Date().toISOString().slice(0, 7);
    var cles = [], cartes = [];
    var R = D.reel;
    if (R) {
      var s = R.stands || {}, p = R.partenaires || {}, a = R.artistes || {};
      var lPlan = peut('plan') ? '#/plan/emplacements' : '', lPart = peut('partenaires') ? '#/partenaires/fiches' : '', lArt = peut('artistes') ? '#/artistes' : '';
      cles.push(cle('Stands attribués', fmt(s.attribues) + '<small> / ' + fmt(s.total) + '</small>', fmt(s.libres) + ' libres · ' + fmt(s.payes) + ' payés', lPlan));
      cles.push(cle('Partenaires signés', euros(p.montant_signe_ht) + '<small> HT</small>', fmt(p.signes) + ' signés · ' + fmt(p.en_cours) + ' en cours', lPart));
      cles.push(cle('Coûts artistes', euros(a.cout_compte_ht) + '<small> HT</small>', 'réserve ' + euros(a.reserve_ht) + ' HT', lArt));
      cartes.push(carte('Stands', 'Depuis le plan, comptés au BP une fois payés', lPlan, 'Voir les emplacements',
        barre([[s.attribues, 'var(--marine)', 'attribués'], [s.en_option, 'var(--ciel)', 'en option'], [s.libres, '#D9D2C3', 'libres']], Number(s.total) || 0) +
        lignes([['Emplacements exposants', fmt(s.total)], ['Payés', fmt(s.payes)], ['Encaissé HT', euros(s.montant_paye_ht)]])));
      cartes.push(carte('Partenaires', 'Depuis les fiches, le montant signé alimente le BP', lPart, 'Voir les fiches partenaires',
        lignes([['Signés', fmt(p.signes)], ['Montant signé HT', euros(p.montant_signe_ht)], ['En cours', fmt(p.en_cours), p.en_cours > 0], ['En cours HT, non compté', euros(p.montant_en_cours_ht)]])));
      cartes.push(carte('Artistes', 'Depuis les coûts confirmés', lArt, 'Voir les artistes',
        lignes([['Confirmés', fmt(a.confirmes)], ['Coûts comptés HT', euros(a.cout_compte_ht)], ['Réserve HT', euros(a.reserve_ht)], ['Lignes à chiffrer', fmt(a.a_chiffrer), a.a_chiffrer > 0]])));
    }
    if (D.expo) {
      var e = D.expo, n = function (f) { return e.filter(f).length; };
      var prospects = n(function (x) { return x.etape === 'prospect'; }), contact = n(function (x) { return ['appele', 'devis_envoye'].indexOf(x.etape) >= 0; }),
        fiches = n(function (x) { return x.etape === 'fiche_recue'; }), ouverts = n(function (x) { return x.acces_ouvert; }), payes = n(function (x) { return x.facture_ticket === 'payee'; });
      // Place à confirmer : exposant engagé (espace ouvert), emplacement pas encore réglé
      var engage = function (x) { return x.type_contact === 'exposant' && x.acces_ouvert && x.etape !== 'refuse' && x.etape !== 'desiste'; };
      var aConfirmer = n(function (x) { return engage(x) && x.facture_ticket !== 'payee'; }), devis = n(function (x) { return engage(x) && x.facture_ticket === 'envoyee'; });
      var msg = D.messages;
      cles.push(cle('Fiches exposants', fmt(fiches), 'reçues · ' + fmt(contact) + ' en contact', '#/exposants'));
      if (msg) cles.push(cle('Messages', fmt(msg), 'd\'exposants, à traiter', '#/exposants/messages', true));
      cartes.push(carte('Exposants', 'Suivi des structures, de la prospection au ticket', '#/exposants', 'Voir les exposants',
        lignes([['Prospects', fmt(prospects)], ['En contact', fmt(contact)], ['Fiches reçues', fmt(fiches)], ['Accès ouverts', fmt(ouverts)], ['Places confirmées', fmt(payes)],
          ['Places à confirmer', fmt(aConfirmer) + (devis ? '<small> dont ' + fmt(devis) + ' devis envoyé' + (devis > 1 ? 's' : '') + '</small>' : ''), aConfirmer > 0], ['Messages à traiter', msg === null ? '·' : fmt(msg), msg > 0]])));
      // Prochaines dates limites des exposants (réglables dans Exposants, Réglages)
      if (D.dates && window.FLORE_BILAN) {
        var T = window.FLORE_BILAN.lesDates(D.dates), auj = new Date(T.auj + 'T12:00:00Z');
        var dans = function (jour) { var k = Math.round((new Date(String(jour) + 'T12:00:00Z') - auj) / 86400000); return k === 0 ? 'aujourd\'hui' : k === 1 ? 'demain' : 'J-' + fmt(k); };
        if (T.prochaine) cles.push(cle('Prochaine date exposants', esc(T.prochaine.quand.replace(/^À partir du /, '')), esc(T.prochaine.titre) + ' · ' + dans(T.prochaine.jour), '#/exposants/reglages', aConfirmer > 0 && T.prochaine.cle !== 'paiement'));
        cartes.push(carte('Dates limites exposants', 'Plus d\'envoi ni de validation : le paiement de l\'emplacement confirme la place', '#/exposants/reglages', 'Régler les dates',
          lignes(T.liste.map(function (x) {
            var etatD = x.passee ? (x.cle === 'paiement' ? 'ouvert' : 'passée') : dans(x.jour);
            return [esc(x.titre), esc(x.quand.replace(/^À partir du /, 'dès le ')) + ' <small>' + etatD + '</small>', T.prochaine && T.prochaine.cle === x.cle];
          }).concat([['Places à confirmer', fmt(aConfirmer), aConfirmer > 0 && T.liste[0].passee]]))));
      }
    }
    if (D.eq && D.eq.length) {
      var postes = D.eq.filter(function (d) { return d.chemin === 'postes'; }).map(function (d) { return d.donnees || {}; });
      var equipes = D.eq.filter(function (d) { return d.chemin === 'equipes'; }).map(function (d) { return d.donnees || {}; });
      var besoin = 0, pris = 0, clesVides = 0;
      postes.forEach(function (q) {
        var b = Number(q.besoin) || 0, k = Math.min((q.profilIds || []).length, b);
        besoin += b; pris += k; if (q.cle && k < b) clesVides++;
      });
      var sansResp = equipes.filter(function (t) { return !t.responsableId; }).length;
      cles.push(cle('Personnes placées', fmt(pris) + '<small> / ' + fmt(besoin) + '</small>', clesVides ? fmt(clesVides) + ' postes clés incomplets' : 'postes clés complets', '#/equipes/equipes', clesVides > 0));
      cartes.push(carte('Équipes', 'Depuis l\'outil Équipes', '#/equipes/equipes', 'Voir les équipes',
        barre([[pris, 'var(--vert)', 'placées'], [Math.max(0, besoin - pris), '#D9D2C3', 'à placer']], besoin) +
        lignes([['Équipes', fmt(equipes.length)], ['Sans responsable', fmt(sansResp), sansResp > 0], ['Postes', fmt(postes.length)], ['Postes clés incomplets', fmt(clesVides), clesVides > 0]])));
    }
    // Livrables du mois ou en retard
    var noms = {}; (D.part || []).forEach(function (q) { noms[q.id] = q; });
    var retard = D.liv.filter(function (l) { return String(l.mois) < moisCourant; }).length;
    var lLiv = peut('partenaires') ? '#/partenaires/livrables' : '';
    if (D.liv.length) cles.push(cle('Livrables à traiter', fmt(D.liv.length), retard ? 'dont ' + fmt(retard) + ' en retard' : 'tous prévus ce mois', lLiv, retard > 0));
    // Repères : date, budget de référence, dernière lecture
    var heure = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    cartes.push(carte('Repères', 'Le BP 2027 fait foi, sur les mêmes lignes', peut('compta') ? '#/compta/bp2027' : '', 'Voir le BP 2027',
      lignes([['Festival', 'samedi 17 avril 2027'], ['Compte à rebours', 'J-' + fmt(j)], ['Budget de référence', 'BP 2027, onglet Compta'], ['Dernière lecture', heure + ', en direct']]), 'tb-reperes'));

    var h = '<div class="titre-vue tb-titre"><h1>Aujourd\'hui</h1><p>J-' + j + ' · samedi 17 avril 2027 · lu en direct dans la base</p></div>';
    if (cles.length) h += '<section class="tb-cles" aria-label="Chiffres clés" style="--n:' + cles.length + '">' + cles.join('') + '</section>';
    h += '<div class="tb-grille">' + cartes.join('') + '</div>';
    if (D.liv.length) {
      var reste = D.liv.length - 12;
      h += carte('Livrables partenaires', 'En retard ou prévus ce mois · ' + fmt(D.liv.length) + (retard ? ' dont ' + fmt(retard) + ' en retard' : ''), lLiv, 'Voir les livrables',
        '<div class="tb-liv"><table><thead><tr><th>Partenaire</th><th>Livrable</th><th>Mois</th><th>État</th></tr></thead><tbody>' +
        D.liv.slice(0, 12).map(function (l) {
          var q = noms[l.partenaire_id] || {}, enRetard = String(l.mois) < moisCourant;
          return '<tr class="cl" data-tb-lien="#/partenaires/fiches/' + esc(q.slug || '') + '"><td class="tb-liv-p"><span class="part-nom"><i class="part-pt" style="background:' + esc(q.couleur || '#163657') + '"></i>' + esc(q.nom || '') + '</span></td>' +
            '<td class="tb-liv-l">' + esc(l.libelle) + '</td><td class="tb-liv-m">' + esc(new Date(l.mois + '-01').toLocaleDateString('fr-FR', { month: 'long' })) + '</td>' +
            '<td class="tb-liv-e">' + (enRetard ? '<span class="tag rouge">En retard</span>' : '<span class="tag type">Ce mois</span>') + '</td></tr>';
        }).join('') + '</tbody></table></div>' +
        (reste > 0 ? '<p class="tb-suite">Et ' + fmt(reste) + ' autre' + (reste > 1 ? 's' : '') + ' dans les livrables partenaires.</p>' : ''), 'tb-large');
    }
    if (D.asso && D.asso.length) {
      var assoRetard = D.asso.filter(function (x) { return joursAvant(x.echeance) < 0; }).length;
      h += carte('Échéances association', 'Démarches et documents à moins de 30 jours · ' + fmt(D.asso.length) + (assoRetard ? ' dont ' + fmt(assoRetard) + ' en retard' : ''), '#/association', 'Voir l\'association',
        '<div class="tb-liv"><table><thead><tr><th>Type</th><th>Intitulé</th><th>Échéance</th><th>État</th></tr></thead><tbody>' +
        D.asso.slice(0, 10).map(function (x) {
          var n = joursAvant(x.echeance);
          return '<tr class="cl" data-tb-lien="#/association"><td class="tb-liv-p">' + esc(x.type) + '</td>' +
            '<td class="tb-liv-l">' + esc(x.titre) + (x.sous ? ' <small class="doux">' + esc(x.sous) + '</small>' : '') + '</td>' +
            '<td class="tb-liv-m">' + esc(new Date(x.echeance + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })) + '</td>' +
            '<td class="tb-liv-e">' + (n < 0 ? '<span class="tag rouge">En retard</span>' : '<span class="tag manque">' + (n === 0 ? 'Aujourd\'hui' : 'Dans ' + n + ' j') + '</span>') + '</td></tr>';
        }).join('') + '</tbody></table></div>' +
        (D.asso.length > 10 ? '<p class="tb-suite">Et ' + fmt(D.asso.length - 10) + ' autre' + (D.asso.length > 11 ? 's' : '') + ' dans l\'onglet Association.</p>' : ''), 'tb-large');
    }
    z.innerHTML = h;
  }
  var dernier = null;   // fluidité : dernier état lu, réaffiché tout de suite au retour sur l'onglet
  async function actualiser() { try { var D = await lire(); dernier = D; if (vue.ouverte) rendre(D); } catch (e) { var z = $('#tb-vue'); if (z) z.innerHTML = '<div class="vide">Lecture impossible pour l\'instant.</div>'; } }

  // La pastille de l'onglet Exposants a changé : on relit (nouveau message ou message traité)
  var dernierMessages = null;
  document.addEventListener('qg:messages-exposants', function (ev) {
    var n = ev.detail && ev.detail.n, change = dernierMessages !== null && n !== dernierMessages;
    dernierMessages = n;
    if (vue.ouverte && change) actualiser();
  });

  document.addEventListener('click', function (ev) {
    if (!vue.ouverte) return;
    var t = ev.target.closest('[data-tb-lien]'); if (t) location.hash = t.getAttribute('data-tb-lien');
  });

  async function ouvrirVue(conteneur) {
    vue.ouverte = true;
    conteneur.innerHTML = '<div id="tb-vue"><div class="chargement">Chargement…</div></div>';
    if (dernier) { rendre(dernier); actualiser(); } else await actualiser();
    var c = api.client, m = null;
    var relire = function () { clearTimeout(m); m = setTimeout(actualiser, 600); };
    ['emplacements', 'partenaires', 'livrables', 'artistes_couts', 'exposants', 'outils_docs', 'association_demarches', 'association_docs'].forEach(function (t) {
      var f = { event: '*', schema: 'public', table: t }; if (t === 'outils_docs') f.filter = 'outil=eq.equipes';
      var ch = c.channel('qg-tb-' + t + '-' + Math.random().toString(36).slice(2)).on('postgres_changes', f, relire).subscribe();
      vue.desabonner.push(function () { try { c.removeChannel(ch); } catch (e) { /* déjà fermé */ } });
    });
  }
  function fermerVue() { vue.ouverte = false; vue.desabonner.forEach(function (d) { d(); }); vue.desabonner = []; }
  window.QG_TABLEAU = { ouvrir: ouvrirVue, quitter: fermerVue, visible: visible, reinitialiser: function () { fermerVue(); dernier = null; } };
})();
