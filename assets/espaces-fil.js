// FLORE QG · Bloc « Espace en ligne » commun (bénévoles dans Équipes, journalistes dans Presse)
// Interrupteur d'ouverture (admin), lien vers l'espace, conversations avec réponse (rpc espace_message_flore).
// Le module appelle ESPACES.monter('benevole' | 'presse', ctx) après chaque rendu : le bloc se peint depuis son cache
// et se relit s'il date de plus de 20 secondes. Aucun e-mail n'est envoyé.
(function () {
  'use strict';
  var api = window.FLORE_API;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function toast(m, t) { var U = window.FLORE_UI; if (U && U.toast) U.toast(m, { type: t }); }
  function quand(d) { var x = new Date(d); return x.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) + ' ' + x.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); }
  var CONF = {
    benevole: { col: 'benevole_espace_ouvert', titre: 'Espace équipe', url: 'https://exposants.flore-festival.fr/benevole/', qui: 'chaque membre accepté (bénévole, comité, bureau, production), avec l\'e-mail de sa fiche,' },
    presse: { col: 'presse_espace_ouvert', titre: 'Espace presse', url: 'https://exposants.flore-festival.fr/presse/', qui: 'les journalistes dont une demande est acceptée' }
  };
  var C = {}, ctxs = {}, ouvert = {};

  async function lire(esp) {
    var c = api.client, k = CONF[esp];
    var r = await Promise.all([
      c.from('parametres').select(k.col).maybeSingle(),
      c.from('espaces_messages').select('*').eq('espace', esp).order('cree_le').limit(3000),
      esp === 'benevole' ? c.from('personnes').select('id,prenom,nom').eq('type', 'benevole').limit(5000) : c.from('presse_demandes').select('email,prenom,nom,media').order('cree_le').limit(2000)
    ]);
    if (r[1].error) throw r[1].error;
    var noms = {};
    (r[2].data || []).forEach(function (x) { noms[esp === 'benevole' ? x.id : x.email] = esp === 'benevole' ? [x.prenom, x.nom].filter(Boolean).join(' ') : x.prenom + ' ' + x.nom + ' · ' + x.media; });
    var fils = {};
    (r[1].data || []).filter(function (m) { return m.espace === esp; }).forEach(function (m) { (fils[m.cible] = fils[m.cible] || []).push(m); });
    C[esp] = { le: Date.now(), ouvert: !!(r[0].data && r[0].data[k.col]), fils: fils, noms: noms };
  }
  function peindre(esp) {
    var z = document.querySelector('[data-esp-bloc="' + esp + '"]'); if (!z) return;
    var k = CONF[esp], d = C[esp], ctx = ctxs[esp] || {};
    if (!d) { z.innerHTML = '<section class="esp"><p class="esp-vide">Chargement de l\'espace en ligne…</p></section>'; return; }
    var cibles = Object.keys(d.fils).sort(function (a, b) { var A = d.fils[a], B = d.fils[b]; return A[A.length - 1].cree_le < B[B.length - 1].cree_le ? 1 : -1; });
    var nonLus = cibles.filter(function (c) { return d.fils[c].some(function (m) { return m.auteur === 'membre' && !m.lu_flore_le; }); }).length;
    var h = '<section class="esp"><header class="esp-tete"><div><h2>' + k.titre + ' en ligne' + (nonLus ? ' <span class="esp-n">' + nonLus + '</span>' : '') + '</h2>' +
      '<p>' + (d.ouvert ? 'Ouvert : ' + k.qui + ' se connectent par code sur <a href="' + k.url + '" target="_blank" rel="noopener">' + k.url.replace('https://', '') + '</a>. Aucun e-mail ne part tout seul.' :
        'Fermé : personne ne peut se connecter. <a href="' + k.url + '?demo" target="_blank" rel="noopener">Voir l\'aperçu</a>.') + '</p></div>' +
      (ctx.admin ? '<button class="esp-btn ' + (d.ouvert ? '' : 'esp-oui') + '" data-esp-inter="' + esp + '">' + (d.ouvert ? 'Fermer l\'espace' : 'Ouvrir l\'espace') + '</button>' : '<span class="esp-etat' + (d.ouvert ? ' on' : '') + '">' + (d.ouvert ? 'Ouvert' : 'Fermé') + '</span>') + '</header>';
    h += cibles.length ? '<div class="esp-fils">' + cibles.map(function (c) {
      var L = d.fils[c], nl = L.some(function (m) { return m.auteur === 'membre' && !m.lu_flore_le; }), der = L[L.length - 1], o = ouvert[esp + c];
      return '<article class="esp-fil' + (nl ? ' esp-nl' : '') + (o ? ' esp-o' : '') + '"><button class="esp-fil-t" data-esp-fil="' + esp + '" data-c="' + esc(c) + '"><b>' + esc(d.noms[c] || c) + '</b><span>' + esc(der.texte.slice(0, 90)) + '</span><small>' + (nl ? 'Nouveau · ' : '') + quand(der.cree_le) + '</small></button>' +
        (o ? '<div class="esp-msgs">' + L.map(function (m) { return '<div class="esp-m esp-' + m.auteur + '"><p>' + esc(m.texte).replace(/\n/g, '<br>') + '</p><small>' + (m.auteur === 'flore' ? 'FLORE' : esc((d.noms[c] || '').split(' · ')[0])) + ' · ' + quand(m.cree_le) + '</small></div>'; }).join('') + '</div>' +
          (ctx.ecriture || ctx.admin ? '<form class="esp-rep" data-esp-rep="' + esp + '" data-c="' + esc(c) + '"><textarea name="t" rows="2" maxlength="4000" required placeholder="Votre réponse, visible dans son espace"></textarea><button class="esp-btn esp-oui">Répondre</button></form>' : '') : '') + '</article>';
    }).join('') + '</div>' : '<p class="esp-vide">Aucun message pour l\'instant. Les questions posées depuis l\'espace arrivent ici.</p>';
    z.innerHTML = h + '</section>';
  }
  async function monter(esp, ctx) {
    ctxs[esp] = ctx || {}; lier(); peindre(esp);
    if (!C[esp] || Date.now() - C[esp].le > 20000) { try { await lire(esp); peindre(esp); } catch (e) { var z = document.querySelector('[data-esp-bloc="' + esp + '"]'); if (z) z.innerHTML = ''; } }
  }
  var lie = false;
  function lier() {
    if (lie) return; lie = true;
    document.addEventListener('click', async function (ev) {
      var t = ev.target.closest('[data-esp-inter]');
      if (t) {
        var esp = t.getAttribute('data-esp-inter'), k = CONF[esp], o = !C[esp].ouvert, u = {};
        if (o && !(await window.FLORE_UI.confirmer(t, { texte: 'Ouvrir l\'' + k.titre.toLowerCase() + ' ?', consequence: k.qui.charAt(0).toUpperCase() + k.qui.slice(1) + ' pourront se connecter par code. Aucun e-mail ne part tout seul.', ok: 'Ouvrir' }))) return;
        t.disabled = true; u[k.col] = o;
        var r = await api.client.from('parametres').update(u).eq('id', true).select(k.col);
        if (r.error || !(r.data || []).length) { toast(r.error ? r.error.message : 'Rien n\'a été enregistré : droits insuffisants ou réglages introuvables.', 'erreur'); t.disabled = false; return; }
        C[esp].ouvert = o; toast(o ? 'Espace ouvert' : 'Espace fermé', 'ok'); peindre(esp); return;
      }
      var f = ev.target.closest('[data-esp-fil]');
      if (f) {
        var e2 = f.getAttribute('data-esp-fil'), c = f.getAttribute('data-c'), cle = e2 + c;
        ouvert[cle] = !ouvert[cle]; peindre(e2);
        if (ouvert[cle] && C[e2].fils[c].some(function (m) { return m.auteur === 'membre' && !m.lu_flore_le; })) {
          var r2 = await api.client.rpc('espace_messages_lus', { p_espace: e2, p_cible: c });
          if (!r2.error) { C[e2].fils[c].forEach(function (m) { if (m.auteur === 'membre') m.lu_flore_le = new Date().toISOString(); }); peindre(e2); }
        }
      }
    });
    document.addEventListener('submit', async function (ev) {
      var f = ev.target.closest('[data-esp-rep]'); if (!f) return; ev.preventDefault();
      var esp = f.getAttribute('data-esp-rep'), b = f.querySelector('button'); b.disabled = true;
      var r = await api.client.rpc('espace_message_flore', { p_espace: esp, p_cible: f.getAttribute('data-c'), p_texte: f.t.value });
      if (r.error) { toast(r.error.message, 'erreur'); b.disabled = false; return; }
      toast('Réponse envoyée dans son espace', 'ok'); await lire(esp); peindre(esp);
    });
  }
  window.ESPACES = { monter: monter, html: function (esp) { return '<div data-esp-bloc="' + esp + '"></div>'; } };
})();
