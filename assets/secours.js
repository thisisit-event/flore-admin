// FLORE QG · Secours (admin complet, #/secours) : quoi faire si Claude ne tourne plus, et le mode manuel (Morgan, 29/12/2026).
// Le mode manuel est coupé et verrouillé : il faut écrire MANUEL pour l'ouvrir. Il ne modifie jamais ce que Claude calcule :
// tout ce qui est saisi va dans UN document à part (outils_docs, outil bp2027, chemin secours, doc courant), posé par-dessus
// à la lecture par l'Accueil et la Communication. Le couper rend l'affichage automatique tel quel, la saisie est gardée.
// Cet écran ne publie rien et ne paie rien. Aucun chiffre ni aucun nom dans ce fichier public.
(function () {
  'use strict';
  var api = window.FLORE_API, UI = window.FLORE_UI;
  var $ = function (s) { return document.querySelector(s); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var RES = [['ig', 'Instagram'], ['story', 'Story Instagram'], ['fb', 'Facebook'], ['tiktok', 'TikTok'], ['youtube', 'YouTube'], ['linkedin', 'LinkedIn']];
  var NOM = { ig: 'Instagram', essai: 'Instagram', story: 'Instagram', fb: 'Facebook', tiktok: 'TikTok', youtube: 'YouTube', linkedin: 'LinkedIn' };
  var ETATS = [['prevu', 'Prévu'], ['programme', 'Programmé'], ['publie', 'Publié']];
  var CH = [['billets', 'Billets vendus', 'Weezevent, participants'], ['sponsors', 'Nouveaux sponsors, en € HT', 'Contrats signés'], ['médias', 'Médias', 'Articles et passages'], ['abonnés', 'Abonnés Instagram', 'Le profil Instagram']];
  var S = { ouvert: false, m: null, P: [], D: null, edit: null, verrou: false, occupe: false };

  function auj() { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date()); }
  function plus(i, n) { var d = new Date(i + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  function jm(i) { return i.slice(8, 10) + '/' + i.slice(5, 7); }
  function jourLong(i) { return new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(i + 'T00:00:00Z')); }
  function maj(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
  function heure(x) { return String(x || '').replace(/^0/, '').replace(':', ' h ').replace(/ h 00$/, ' h'); }

  // ------------------------------------------------------------------ Base
  function demoOn() { return !!(window.QG && window.QG.moi.demo); }
  async function lireDoc(chemin) {
    var r = await api.client.from('outils_docs').select('donnees').eq('outil', 'bp2027').eq('chemin', chemin).eq('doc_id', 'courant').maybeSingle();
    if (r.error) throw r.error;
    return r.data ? r.data.donnees : null;
  }
  // changer(f) : relit le document juste avant d'écrire, pour ne rien perdre de ce qu'un autre appareil vient de saisir
  async function changer(f) {
    if (demoOn()) { f(S.m); return; }
    var m = (await lireDoc('secours')) || {}; m.chiffres = m.chiffres || {}; m.posts = m.posts || {}; f(m);
    var r = await api.client.from('outils_docs').upsert({ outil: 'bp2027', chemin: 'secours', doc_id: 'courant', donnees: m }, { onConflict: 'outil,chemin,doc_id' }).select('doc_id');
    if (r.error || !(r.data || []).length) throw r.error || new Error('refus');
    S.m = m;
  }

  // ------------------------------------------------------------------ Par-dessus le calcul automatique (Accueil et Communication)
  function fusion(P, m) {
    if (!m || !m.actif) return P;
    var M = m.posts || {}, vus = {};
    var L = P.map(function (p) { vus[p.id] = 1; return M[p.id] ? Object.assign({}, p, M[p.id], { manuel: true }) : p; });
    Object.keys(M).forEach(function (id) { if (!vus[id]) L.push(Object.assign({ images: 0 }, M[id], { id: id, manuel: true })); });
    return L.filter(function (p) { return !p.enleve && p.date && Array.isArray(p.reseaux); });
  }
  function sorties(P, i) {
    var L = [];
    P.forEach(function (p) {
      if (p.date !== i || p.etat === 'retrait') return;
      p.reseaux.forEach(function (r) { if (NOM[r]) L.push({ id: p.id, reseau: NOM[r], heure: p.heure || '12:00', etat: p.etat === 'publie' || p.etat === 'programme' ? p.etat : 'a_programmer', texte: p.titre || p.texte || '', genre: r === 'story' ? 'Story' : r === 'essai' ? 'Réel d\'essai' : '', img: p.img || '', lien: '', bat: '' }); });
    });
    return L.sort(function (a, b) { return a.heure < b.heure ? -1 : 1; });
  }
  function surAccueil(D, m, cal) {
    if (!m || !m.actif || !D) return D;
    D = Object.assign({}, D, { manuel: m.depuis || '' });
    D.objectifs = (D.objectifs || []).map(function (o) { var c = (m.chiffres || {})[o.nom]; return c && typeof c.v === 'number' ? Object.assign({}, o, { valeur: c.v }) : o; });
    if (m.chiffres && m.chiffres.billets) D.billets_au = m.chiffres.billets.le;
    if (cal && cal.posts) { var P = fusion(cal.posts, m), a = auj(), J = {}; J[a] = sorties(P, a); J[plus(a, 1)] = sorties(P, plus(a, 1)); D.journee = Object.assign({}, D.journee, { jours: J, illisibles: [] }); }
    return D;
  }

  // ------------------------------------------------------------------ Le guide
  function l(u, t) { return '<a href="' + u + '" target="_blank" rel="noopener">' + t + '</a>'; }
  function i(u, t) { return '<a href="' + u + '">' + t + '</a>'; }
  var GUIDE = [
    ['Tout de suite', ['Regarde les pubs : elles continuent à dépenser sans personne. Mets-les en pause si tu ne peux pas les suivre. ' + l('https://adsmanager.facebook.com/', 'Gestionnaire de pubs'), 'Regarde ce qui est déjà programmé, pour ne rien publier en double. ' + l('https://business.facebook.com/', 'Meta Business Suite') + ', ' + l('https://publish.buffer.com/', 'Buffer'), 'Passe en mode manuel, plus bas sur cette page.']],
    ['Chaque jour, 20 minutes', ['Les mails de contact@ : exposants, artistes et partenaires d\'abord. ' + l('https://mail.infomaniak.com/', 'Ouvrir la boîte'), 'Le post du jour : prends un modèle, change le texte, publie. ' + l('https://www.canva.com/folder/FAHfIMtcAwQ', 'Modèles Canva') + ', ' + i('#/com', 'Calendrier'), 'Les commentaires et les messages. ' + l('https://business.facebook.com/latest/inbox', 'Messagerie Meta'), 'Ce qui est à payer ou à rendre. ' + i('#/tableau/aujourdhui', 'Carnet de suivi')]],
    ['Chaque lundi, 1 heure', ['Les billets vendus, à noter plus bas. ' + l('https://admin.weezevent.com/', 'Weezevent'), 'La banque et les factures. ' + l('https://app.pennylane.com/', 'Pennylane') + ', ' + i('#/compta', 'Budget'), 'Les exposants : demandes, places payées, pièces manquantes. ' + i('#/exposants', 'Exposants'), 'Les artistes : contrats, dates limites. ' + i('#/artistes', 'Artistes'), 'Ce qui est promis aux partenaires. ' + i('#/partenaires', 'Partenaires')]],
    ['Ce qui continue tout seul', ['Le site, la billetterie, les espaces exposants et partenaires, ce Dashboard.', 'Les posts déjà programmés chez Meta et Buffer. Ceux du Mac partent si le Mac reste allumé.']],
    ['Ce qui s\'arrête', ['Les réponses, les relances et la prospection automatiques.', 'Les chiffres de l\'accueil et le calendrier de la com : ils restent à la dernière date calculée.', 'La sauvegarde du dimanche. La dernière reste dans iCloud, dossier sauvegardes.']],
    ['Pour confier FLORE à quelqu\'un', ['Le document « Reprendre FLORE » est dans iCloud, FLORE, 2 PDF. Il contient les dates, les contrats et les décisions.']]
  ];
  function guide(ouvert) {
    return '<section class="se-g"><h2>Sans Claude, je fais quoi ?</h2>' + GUIDE.map(function (g, k) { return '<details' + (ouvert && k < 2 ? ' open' : '') + '><summary>' + g[0] + '</summary><ul>' + g[1].map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul></details>'; }).join('') + '</section>';
  }

  // ------------------------------------------------------------------ Le mode manuel
  function verrou() {
    return '<section class="se-v"><h2>Mode manuel</h2><p><b>Coupé.</b> Claude s\'occupe des chiffres et du calendrier.</p>' +
      (S.verrou ? '<form id="se-ouvrir"><label for="se-mot">Écris MANUEL pour l\'ouvrir</label><input id="se-mot" autocomplete="off" autocapitalize="characters" spellcheck="false"><div class="se-b"><button class="se-1">Ouvrir</button><button type="button" data-se="annuler">Annuler</button></div></form>'
        : '<p class="se-p">À ouvrir seulement si Claude ne répond plus. Rien n\'est effacé, et tu peux revenir en arrière.</p><div class="se-b"><button type="button" data-se="deverrouiller">Passer en mode manuel</button></div>') + '</section>';
  }
  function chiffres() {
    var O = (S.D && S.D.objectifs) || [];
    return '<section><h2>Les chiffres</h2><form id="se-ch">' + CH.map(function (c, k) {
      var m = S.m.chiffres[c[0]], o = O.filter(function (x) { return x.nom === c[0]; })[0], v = m ? m.v : o && typeof o.valeur === 'number' ? o.valeur : '';
      return '<label for="se-c' + k + '"><b>' + c[1] + '</b><small>' + (m ? 'Noté le ' + jm(m.le) : 'Dernier calcul de Claude') + ' · ' + c[2] + '</small></label><input id="se-c' + k + '" inputmode="numeric" value="' + esc(v) + '" data-avant="' + esc(v) + '">';
    }).join('') + '<div class="se-b"><button class="se-1">Enregistrer les chiffres</button></div></form></section>';
  }
  function champ(p) {
    var neuf = !p.id;
    return '<form id="se-po" class="se-fo" data-id="' + esc(p.id || '') + '"><label for="se-ti"><b>Titre</b></label><input id="se-ti" maxlength="120" value="' + esc(p.titre || '') + '">' +
      '<div class="se-2"><div><label for="se-da"><b>Jour</b></label><input id="se-da" type="date" value="' + esc(p.date || auj()) + '"></div><div><label for="se-he"><b>Heure</b></label><input id="se-he" type="time" value="' + esc(p.heure || '18:00') + '"></div></div>' +
      '<fieldset><legend>Où</legend>' + RES.map(function (r) { return '<label class="se-k"><input type="checkbox" name="res" value="' + r[0] + '"' + ((p.reseaux || ['ig']).indexOf(r[0]) >= 0 ? ' checked' : '') + '>' + r[1] + '</label>'; }).join('') + '</fieldset>' +
      '<fieldset><legend>Où ça en est</legend>' + ETATS.map(function (e) { var ici = p.etat === e[0] || (e[0] === 'prevu' && ['programme', 'publie'].indexOf(p.etat) < 0); return '<label class="se-k"><input type="radio" name="etat" value="' + e[0] + '"' + (ici ? ' checked' : '') + '>' + e[1] + '</label>'; }).join('') + '</fieldset>' +
      '<label for="se-te"><b>Texte</b></label><textarea id="se-te" rows="6" maxlength="5000">' + esc(p.texte || '') + '</textarea>' +
      '<div class="se-b"><button class="se-1">Enregistrer</button><button type="button" data-se="fermer">Annuler</button>' + (neuf ? '' : '<button type="button" class="se-0" data-se="enlever">Enlever</button>') + '</div></form>';
  }
  function publications() {
    var a = auj(), L = fusion(S.P, S.m).filter(function (p) { return p.date >= plus(a, -1); }).sort(function (x, y) { return x.date + x.heure < y.date + y.heure ? -1 : 1; }), jour = '';
    return '<section><h2>Les publications</h2><p class="se-p">Ici tu tiens le calendrier. La publication se fait sur Instagram, Facebook ou Meta.</p>' +
      (S.edit === 'neuf' ? champ({}) : '<div class="se-b"><button type="button" class="se-1" data-se="neuf">Ajouter une publication</button></div>') +
      '<ul class="se-l">' + L.slice(0, 40).map(function (p) {
        var t = p.date !== jour ? '<li class="se-j">' + esc(maj(jourLong(jour = p.date))) + '</li>' : '', e = ETATS.filter(function (x) { return x[0] === p.etat; })[0];
        return t + '<li>' + (S.edit === p.id ? champ(p) : '<button type="button" class="se-po" data-se="editer" data-id="' + esc(p.id) + '"><b>' + esc(p.titre || 'Sans titre') + '</b><small>' + esc(heure(p.heure) + ' · ' + p.reseaux.map(function (r) { return r === 'story' ? 'Story' : r === 'essai' ? 'Réel d\'essai' : NOM[r] || r; }).join(', ') + ' · ' + (e ? e[1] : 'Prévu')) + '</small></button>') + '</li>';
      }).join('') + '</ul>' + (L.length > 40 ? '<p class="se-p">Les 40 prochaines sont affichées sur ' + L.length + '.</p>' : L.length ? '' : '<p class="se-p">Rien de prévu.</p>') + '</section>';
  }
  function rendre(focus) {
    var v = $('#se-vue'); if (!v || !S.ouvert) return;
    var on = !!S.m.actif;
    v.innerHTML = '<h1>Secours</h1>' + (demoOn() ? '<p class="se-demo">Démonstration : tout est inventé.</p>' : '') +
      (on ? '<section class="se-v on"><p><b>Mode manuel ouvert' + (S.m.depuis ? ' depuis le ' + jm(S.m.depuis) : '') + '.</b> L\'accueil et le calendrier montrent ce que tu notes ici.</p><div class="se-b"><button type="button" data-se="couper">Rendre la main à Claude</button></div></section>' + chiffres() + publications() + guide(false) : guide(true) + verrou());
    var f = focus && $(focus); if (f) { f.focus({ preventScroll: true }); f.scrollIntoView({ block: 'center' }); }
  }
  async function agir(f, dit, focus) {
    if (S.occupe) return; S.occupe = true;
    try { await changer(f); S.edit = null; S.verrou = false; rendre(focus); UI.toast(dit, { type: 'ok' }); }
    catch (e) { UI.toast('Ce n\'est pas enregistré. Réessaie.', { type: 'erreur' }); }
    S.occupe = false;
  }

  document.addEventListener('click', function (ev) {
    var b = S.ouvert && ev.target.closest('#se-vue [data-se]'); if (!b) return;
    var a = b.dataset.se;
    if (a === 'deverrouiller') { S.verrou = true; rendre('#se-mot'); }
    else if (a === 'annuler') { S.verrou = false; rendre(); }
    else if (a === 'neuf') { S.edit = 'neuf'; rendre('#se-ti'); }
    else if (a === 'editer') { S.edit = b.dataset.id; rendre('#se-ti'); }
    else if (a === 'fermer') { S.edit = null; rendre(); }
    else if (a === 'couper') agir(function (m) { m.actif = false; m.coupe_le = auj(); }, 'Claude reprend la main. Ta saisie est gardée.').then(function () { window.scrollTo(0, 0); });
    else if (a === 'enlever') {
      var id = S.edit, avant = S.m.posts[id] ? JSON.parse(JSON.stringify(S.m.posts[id])) : null;
      UI.confirmer(b, { texte: 'Enlever du calendrier ?', consequence: 'Une publication déjà programmée chez Meta partira quand même : annule-la là-bas aussi.', ok: 'Enlever', danger: true }).then(function (oui) { if (oui) agir(function (m) { m.posts[id] = Object.assign({}, avant, { enleve: true }); }, 'Enlevé du calendrier.'); });
    }
  });
  document.addEventListener('submit', function (ev) {
    if (!S.ouvert || !ev.target.closest('#se-vue')) return; ev.preventDefault();
    var f = ev.target;
    if (f.id === 'se-ouvrir') {
      if ($('#se-mot').value.trim().toUpperCase() !== 'MANUEL') { UI.toast('Écris le mot MANUEL.', { type: 'erreur' }); $('#se-mot').focus(); return; }
      agir(function (m) { m.actif = true; m.depuis = auj(); }, 'Mode manuel ouvert.').then(function () { window.scrollTo(0, 0); });
    }
    if (f.id === 'se-ch') {
      var N = {}, faux = '';
      CH.forEach(function (c, k) { var x = $('#se-c' + k), t = x.value.replace(/[\s\u00a0\u202f]/g, ''); if (t === x.dataset.avant) return; if (!/^\d{1,9}$/.test(t)) faux = faux || c[1]; else N[c[0]] = { v: +t, le: auj() }; });
      if (faux) return void UI.toast(faux + ' : écris un nombre entier.', { type: 'erreur' });
      if (!Object.keys(N).length) return void UI.toast('Aucun chiffre changé.');
      agir(function (m) { Object.assign(m.chiffres, N); }, 'Chiffres enregistrés.');
    }
    if (f.id === 'se-po') {
      var coche = function (n) { return Array.prototype.map.call(f.querySelectorAll('[name=' + n + ']:checked'), function (x) { return x.value; }); };
      var id = f.dataset.id || 'manuel-' + Date.now().toString(36), p = { titre: $('#se-ti').value.trim(), date: $('#se-da').value, heure: $('#se-he').value, reseaux: coche('res'), etat: coche('etat')[0] || 'prevu', texte: $('#se-te').value.trim() };
      var anc = S.P.filter(function (x) { return x.id === id; })[0]; if (anc && anc.reseaux.indexOf('essai') >= 0 && !p.reseaux.length) p.reseaux = ['essai'];
      if (!p.titre || !p.date || !p.heure || !p.reseaux.length) return void UI.toast('Il manque ' + (!p.titre ? 'le titre' : !p.date ? 'le jour' : !p.heure ? 'l\'heure' : 'l\'endroit où publier') + '.', { type: 'erreur' });
      agir(function (m) { m.posts[id] = p; }, 'Publication enregistrée.');
    }
  });

  function demo() {
    var a = auj(); S.m = { actif: /demo-secours=ouvert/.test(location.search), depuis: a, chiffres: {}, posts: {} };
    S.D = { objectifs: [{ nom: 'billets', valeur: 111 }, { nom: 'sponsors', valeur: 2222 }, { nom: 'médias', valeur: 3 }, { nom: 'abonnés', valeur: 3333 }] };
    S.P = [{ id: 'x1', titre: 'Exemple de post', date: a, heure: '18:00', reseaux: ['ig', 'fb'], etat: 'programme', texte: 'Texte inventé.' }, { id: 'x2', titre: 'Exemple de story', date: a, heure: '20:30', reseaux: ['story'], etat: 'prevu', texte: '' }, { id: 'x3', titre: 'Exemple de film avec un titre inventé un peu plus long que les autres', date: plus(a, 2), heure: '18:00', reseaux: ['tiktok', 'youtube'], etat: 'prevu', texte: '' }];
  }
  window.QG_SECOURS = {
    lireDoc: lireDoc, fusion: fusion, surAccueil: surAccueil,
    ouvrir: async function () {
      var q = window.QG.moi; if (!q.admin && !q.demo) { $('#vue').innerHTML = '<div class="vide">Cet écran est réservé à l\'administrateur.</div>'; return; }
      S.ouvert = true; S.edit = null; S.verrou = false; window.scrollTo(0, 0);
      $('#vue').innerHTML = '<div id="se-vue" class="se"><div class="chargement">Chargement…</div></div>';
      if (q.demo) { if (!S.m) demo(); return rendre(); }
      try {
        var r = await Promise.all([lireDoc('secours'), lireDoc('com-calendrier'), lireDoc('accueil')]);
        S.m = r[0] || {}; S.m.chiffres = S.m.chiffres || {}; S.m.posts = S.m.posts || {}; S.P = (r[1] && r[1].posts) || []; S.D = r[2]; rendre();
      } catch (e) { var v = $('#se-vue'); if (v) v.innerHTML = '<h1>Secours</h1><p class="se-demo">Le mode manuel est illisible pour l\'instant. Le guide reste là.</p>' + guide(true); }
    },
    quitter: function () { S.ouvert = false; S.edit = null; S.verrou = false; },
    reinitialiser: function () { S.ouvert = false; S.m = null; S.P = []; S.D = null; S.edit = null; S.verrou = false; }
  };
})();
