// FLORE QG · Recrutement des bénévoles (rubrique « equipes ») : les postes à pourvoir et, pour chacun, un visuel story
// prêt à publier (« On cherche 2 bénévoles · Bar Hall A, samedi soir ») avec le lien d'inscription. Demande de Morgan du
// 12/12/2026. Lit les tables communes postes, affectations et equipes ; écrit seulement le besoin d'un poste
// (droit d'écriture de la rubrique, la base décide). Le visuel est dessiné dans le navigateur (canvas), rien n'est envoyé.
(function () {
  'use strict';
  var api = window.FLORE_API, UI = window.FLORE_UI;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function toast(m, t) { if (UI && UI.toast) UI.toast(m, { type: t }); }

  var JOURS = [['vendredi', 'Vendredi 16 avril', 'Montage'], ['samedi', 'Samedi 17 avril', 'Jour J'], ['dimanche', 'Dimanche 18 avril', 'Démontage']];
  var LIEN = 'flore-festival.fr/benevoles';
  // Postes tenus par des pros ou des partenaires : jamais proposés aux bénévoles
  var PAS_BENEVOLE = /event manager|régie générale|pc organisation/i;
  var R = { ouverte: false, ctx: null, postes: [], aff: [], eq: [], jour: '', tous: false };
  function ecriture() { return !!(R.ctx && R.ctx.ecriture); }
  function hm(t) { var s = String(t || '').slice(0, 5).split(':'); return s.length < 2 ? '' : Number(s[0]) + ' h' + (s[1] !== '00' ? ' ' + s[1] : ''); }
  function jourLib(j, i) { for (var k = 0; k < JOURS.length; k++) if (JOURS[k][0] === j) return JOURS[k][i == null ? 1 : i]; return j; }
  function pris(p) { return R.aff.filter(function (a) { return a.poste_id === p.id; }).length; }
  function manque(p) { return Math.max(0, (p.besoin || 0) - pris(p)); }
  function benevole(p) { return !PAS_BENEVOLE.test(p.nom); }

  async function lire() {
    var c = api.client;
    var r = await Promise.all([
      c.from('postes').select('id,nom,equipe_id,espace,jour,debut,fin,besoin').order('jour').order('debut').limit(2000),
      c.from('affectations').select('poste_id').limit(10000),
      c.from('equipes').select('id,nom').limit(200)
    ]);
    if (r[0].error) throw r[0].error;
    R.postes = r[0].data || []; R.aff = r[1].data || []; R.eq = r[2].data || [];
  }

  // ---------- Écran ----------
  function ligne(p) {
    var m = manque(p), n = pris(p);
    return '<li class="rc-l' + (m ? '' : ' rc-plein') + '"><div class="rc-l-qui"><b>' + esc(p.nom) + '</b><small>' + esc(jourLib(p.jour)) + ' · ' + hm(p.debut) + ' à ' + hm(p.fin) + '</small></div>' +
      '<div class="rc-l-n">' + (m ? '<span><b>' + m + '</b> à trouver</span>' : '<span class="tag vert">Complet</span>') + '<small>' + n + ' sur ' + p.besoin + '</small></div>' +
      '<div class="rc-l-act">' + (ecriture() ? '<span class="rc-pm"><button type="button" data-rc="moins" data-id="' + p.id + '" aria-label="Une place de moins">−</button><button type="button" data-rc="plus" data-id="' + p.id + '" aria-label="Une place de plus">+</button></span>' : '') +
      (m ? '<button type="button" class="btn lime petit" data-rc="story" data-id="' + p.id + '">Visuel story</button>' : '') + '</div></li>';
  }
  function rendre() {
    var z = document.getElementById('rc-vue'); if (!z || !R.ouverte) return;
    var B = R.postes.filter(function (p) { return R.tous || benevole(p); });
    var tot = B.reduce(function (s, p) { return s + (p.besoin || 0); }, 0), ok = B.reduce(function (s, p) { return s + Math.min(p.besoin || 0, pris(p)); }, 0);
    var h = '<div class="titre-vue"><h1>Recrutement</h1><p>Les postes à pourvoir et, pour chacun, un visuel story prêt à publier.</p></div>' +
      '<div class="rc-tete"><div class="rc-chiffre"><b>' + (tot - ok) + '</b><span>places à pourvoir</span></div><div class="rc-chiffre"><b>' + ok + '</b><span>pourvues sur ' + tot + '</span></div>' +
      '<div class="rc-tete-act"><button type="button" class="btn lime" data-rc="story-tout">Visuel « On recrute »</button></div></div>' +
      '<div class="rc-filtres"><div class="eq-chips"><button type="button" data-rc="jour" data-v=""' + (R.jour ? '' : ' aria-pressed="true"') + '>Tous les jours</button>' +
      JOURS.map(function (j) { var n = B.filter(function (p) { return p.jour === j[0]; }).reduce(function (s, p) { return s + manque(p); }, 0);
        return '<button type="button" data-rc="jour" data-v="' + j[0] + '"' + (R.jour === j[0] ? ' aria-pressed="true"' : '') + '>' + j[2] + ' <b>' + n + '</b></button>'; }).join('') + '</div>' +
      '<label class="rc-case"><input type="checkbox" data-rc="tous"' + (R.tous ? ' checked' : '') + '> Voir aussi les postes tenus par des pros</label></div>';
    JOURS.filter(function (j) { return !R.jour || R.jour === j[0]; }).forEach(function (j) {
      var L = B.filter(function (p) { return p.jour === j[0]; });
      if (!L.length) return;
      h += '<section class="eq-bloc"><div class="eq-bloc-t"><h2>' + esc(j[1]) + '</h2><span class="tag">' + esc(j[2]) + '</span></div><ul class="rc-liste">' + L.map(ligne).join('') + '</ul></section>';
    });
    h += '<p class="eq-note">Chaque visuel garde une case vide en bas : posez-y le sticker lien d\'Instagram vers ' + LIEN + '. Cette page n\'est pas encore en ligne : publiez les stories une fois les candidatures ouvertes.</p>';
    z.innerHTML = h;
  }

  // ---------- Visuel story (1080 × 1920) ----------
  var polices = null;
  function chargerPolices() {
    if (polices) return polices;
    var f = [new FontFace('Telegraf', 'url(assets/fonts/telegraf-ultrabold.woff2)', { weight: '800' }), new FontFace('Telegraf', 'url(assets/fonts/telegraf-regular.woff2)', { weight: '400' })];
    polices = Promise.all(f.map(function (x) { return x.load().then(function (y) { document.fonts.add(y); }); })).catch(function () { /* police système */ });
    return polices;
  }
  var logo = null;
  function chargerLogo() {
    if (logo) return logo;
    logo = new Promise(function (ok) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = function () { ok(null); }; i.src = 'assets/logo-flore-blanc.png'; });
    return logo;
  }
  // Coupe un texte en lignes qui tiennent dans la largeur donnée
  function lignes(ctx, texte, larg) {
    var mots = String(texte).split(' '), L = [], cur = '';
    mots.forEach(function (m) { var t = cur ? cur + ' ' + m : m; if (ctx.measureText(t).width > larg && cur) { L.push(cur); cur = m; } else cur = t; });
    if (cur) L.push(cur); return L;
  }
  function grain(ctx, w, h) {
    var d = ctx.getImageData(0, 0, w, h), a = d.data;
    for (var i = 0; i < a.length; i += 4) { var n = (Math.random() - 0.5) * 18; a[i] += n; a[i + 1] += n; a[i + 2] += n; }
    ctx.putImageData(d, 0, 0);
  }
  function nomPoste(p) { return String(p.nom).replace(/\s*·\s*(journée|ouverture|soir|après-midi et soir|jour J|montage|démontage)$/i, ''); }
  async function dessiner(o) {
    await Promise.all([chargerPolices(), chargerLogo()]);
    var W = 1080, H = 1920, c = document.createElement('canvas'); c.width = W; c.height = H;
    var x = c.getContext('2d');
    var g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#4DA9DF'); g.addColorStop(1, '#2E7FB8');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    grain(x, W, H);
    var L = await logo;
    if (L) { var lw = 300, lh = lw * L.height / L.width; x.drawImage(L, (W - lw) / 2, 150, lw, lh); }
    x.textAlign = 'center'; x.fillStyle = '#DAEF52';
    x.font = '800 40px Telegraf, Inter, sans-serif'; x.fillText(o.kicker.toUpperCase().split('').join(String.fromCharCode(8202)), W / 2, 470);
    x.fillStyle = '#FFFFFF'; x.font = '800 132px Telegraf, Inter, sans-serif';
    var y = 640; lignes(x, o.titre, 900).forEach(function (l) { x.fillText(l, W / 2, y); y += 138; });
    x.font = '800 78px Telegraf, Inter, sans-serif'; x.fillStyle = '#15395B';
    y += 30; lignes(x, o.poste, 920).forEach(function (l) { x.fillText(l, W / 2, y); y += 90; });
    x.font = '400 50px Telegraf, Inter, sans-serif'; x.fillStyle = '#FFFFFF';
    y += 30; (o.quand || []).forEach(function (l) { x.fillText(l, W / 2, y); y += 66; });
    // Case vide pour le sticker lien d'Instagram
    var bw = 720, bh = 160, bx = (W - bw) / 2, by = 1450;
    x.strokeStyle = 'rgba(255,255,255,.95)'; x.lineWidth = 3; x.beginPath(); if (x.roundRect) x.roundRect(bx, by, bw, bh, 40); else x.rect(bx, by, bw, bh); x.stroke();
    x.fillStyle = 'rgba(255,255,255,.9)'; x.font = '400 36px Telegraf, Inter, sans-serif';
    x.fillText('Le premier festival sans gluten et sans lactose', W / 2, 1760);
    x.fillText('Ainterexpo, Bourg-en-Bresse', W / 2, 1810);
    return c;
  }
  function fichier(t) { return 'benevoles-' + String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-flore-festival.png'; }
  async function ouvrirStory(o, nom) {
    UI.panneau.ouvrir({ titre: 'Visuel story', contenu: '<div class="rc-story"><div class="vide">Préparation du visuel…</div></div>' });
    try {
      var c = await dessiner(o), url = c.toDataURL('image/png');
      var z = document.querySelector('.rc-story'); if (!z) return;
      z.innerHTML = '<img src="' + url + '" alt="Aperçu du visuel story">' +
        '<div class="rc-story-act"><a class="btn lime" href="' + url + '" download="' + esc(fichier(nom)) + '">Télécharger</a></div>' +
        '<p class="eq-note">Format story Instagram (1080 × 1920). À publier une fois la page bénévoles en ligne.</p>';
    } catch (e) { toast('Visuel impossible : ' + (e.message || e), 'erreur'); }
  }
  function storyPoste(p) {
    var m = manque(p);
    ouvrirStory({ kicker: 'Bénévoles · FLORE 2027', titre: 'On cherche ' + m + ' bénévole' + (m > 1 ? 's' : ''), poste: nomPoste(p),
      quand: [jourLib(p.jour) + ' 2027', hm(p.debut) + ' à ' + hm(p.fin)] }, p.nom + ' ' + p.jour);
  }
  function storyTout() {
    var B = R.postes.filter(benevole), n = B.reduce(function (s, p) { return s + manque(p); }, 0);
    var top = {}; B.forEach(function (p) { if (manque(p)) { var k = nomPoste(p).replace(/\s*(Hall [AB]|:.*)$/i, '').trim(); top[k] = (top[k] || 0) + manque(p); } });
    var fam = Object.keys(top).sort(function (a, b) { return top[b] - top[a]; }).slice(0, 3);
    ouvrirStory({ kicker: 'On recrute', titre: n + ' bénévoles', poste: fam.join(' · ') || 'Bars, accueil, scène', quand: ['Du 16 au 18 avril 2027', 'Un créneau ou tout le week-end'] }, 'on-recrute');
  }

  async function changerBesoin(id, d) {
    var p = R.postes.filter(function (x) { return x.id === id; })[0]; if (!p) return;
    var v = Math.max(0, (p.besoin || 0) + d);
    var r = await api.client.from('postes').update({ besoin: v }).eq('id', id).select('id');
    if (r.error || !(r.data || []).length) return toast(r.error ? (r.error.message || 'Refusé par la base.') : 'Rien n\'a été enregistré : élément introuvable ou droits insuffisants.', 'erreur');
    p.besoin = v; rendre();
  }
  function clic(ev) {
    var b = ev.target.closest('[data-rc]'); if (!b || !R.ouverte) return;
    var a = b.getAttribute('data-rc'), id = b.getAttribute('data-id');
    if (a === 'jour') { R.jour = b.getAttribute('data-v'); rendre(); }
    else if (a === 'story') storyPoste(R.postes.filter(function (p) { return p.id === id; })[0]);
    else if (a === 'story-tout') storyTout();
    else if (a === 'plus') changerBesoin(id, 1);
    else if (a === 'moins') changerBesoin(id, -1);
  }
  function change(ev) { var i = ev.target.closest && ev.target.closest('[data-rc="tous"]'); if (i && R.ouverte) { R.tous = i.checked; rendre(); } }
  async function ouvrir(reste, ctx) {
    R.ouverte = true; R.ctx = ctx || {};
    var v = document.getElementById('vue'); if (v) v.innerHTML = '<div id="rc-vue" class="pr-vue"><div class="vide">Chargement…</div></div>';
    document.addEventListener('click', clic); document.addEventListener('change', change);
    try { await lire(); rendre(); } catch (e) { toast('Lecture impossible : ' + (e.message || e), 'erreur'); }
  }
  function quitter() { R.ouverte = false; document.removeEventListener('click', clic); document.removeEventListener('change', change); }
  window.QG_RECRUTEMENT = { ouvrir: ouvrir, quitter: quitter, reinitialiser: function () { R.jour = ''; R.tous = false; } };
})();
