// FLORE QG · Médiathèque (admin complet) : les éléments de marque rangés une seule fois (logos, affiche, dossiers,
// photos, gabarits, charte), affichés tout seuls dans les espaces pros qui les visent (exposant, presse, partenaire,
// club, équipe). Table mediatheque et bucket privé « mediatheque » : migration 20261215210000_mediatheque de
// flore-exposants. La base décide des droits (admin complet seul en écriture) ; l'écran ne protège rien.
// Démo locale (127.0.0.1 ou localhost, ?demo-mediatheque) : données fictives en mémoire, rien n'est écrit.
(function () {
  'use strict';
  var api = window.FLORE_API, UI = window.FLORE_UI;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function toast(m, type) { if (UI && UI.toast) UI.toast(m, { type: type }); else if (window.QG) QG.toast(m); }
  function erreurTexte(e) {
    var m = (e && (e.message || e.error_description)) || '';
    if (/permission|42501|row-level/i.test(m)) return 'Action réservée à l\'admin.';
    if (/fetch|network|Failed/i.test(m)) return 'Connexion impossible. Réessayez dans un instant.';
    if (/mediatheque_pret_avec_contenu/.test(m)) return 'Un élément prêt a besoin d\'un lien ou d\'un fichier.';
    if (/check constraint|violates/i.test(m)) return 'Une valeur est refusée : lien en https, sans < ni >.';
    if (/mime|size|exceeded|too large/i.test(m)) return 'Fichier refusé : PDF, PNG, JPG, WebP ou ZIP, 50 Mo au plus.';
    return m && m.length < 200 ? m : 'L\'action n\'a pas abouti.';
  }

  var CAT = [['logos', 'Logos'], ['affiche', 'Affiche'], ['dossiers', 'Dossiers'], ['photos', 'Photos'], ['gabarits', 'Gabarits réseaux'], ['charte', 'Charte']];
  var ESP = [['exposant', 'Exposant'], ['presse', 'Presse'], ['partenaire', 'Partenaire'], ['club', 'Club'], ['equipe', 'Équipe']];
  var SUR = /^https:\/\/[^\s<>"']{4,}$/;
  var TYPES = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'application/zip'];
  var S = { ouverte: false, items: null, filtre: 'tous', espace: '', absente: false };

  // ------------------------------------------------------------ Données (base, ou mémoire en démo locale)
  function enDemo() { return !!(window.QG && QG.moi && QG.moi.demo); }
  var memoire = null;
  function demoDonnees() {
    var T = ['exposant', 'presse', 'partenaire', 'club', 'equipe'], d = '2026-12-15T09:00:00Z';
    var L = [
      ['Logo officiel FLORE', 'logos', 'pret', 'SVG', 'https://enjoylife.b-cdn.net/Flore/FLORE-FESTIVAL-LOGO.svg', 'Vectoriel, toutes tailles, fond transparent', 10, T],
      ['Logo FLORE noir', 'logos', 'pret', 'PNG', 'https://espace.flore-festival.fr/assets/logo-flore-noir.png', 'Pour les fonds clairs', 20, T],
      ['Logo FLORE blanc', 'logos', 'pret', 'PNG', 'https://espace.flore-festival.fr/assets/logo-flore-blanc.png', 'Pour les fonds foncés et les photos', 30, T],
      ['Affiche officielle 2027', 'affiche', 'a_venir', null, null, 'En haute définition, à imprimer et à partager', 10, T],
      ['Dossier de présentation', 'dossiers', 'pret', 'PDF', 'https://espace.flore-festival.fr/presentation/', 'Le festival en quelques pages, toujours à jour', 10, T],
      ['Dossier de presse', 'dossiers', 'a_venir', null, null, 'Le festival, ses chiffres et ses contacts presse', 20, ['presse', 'partenaire']],
      ['Photos HD', 'photos', 'a_venir', null, null, 'Ambiance, lieu et équipe, avec leurs crédits', 10, ['presse', 'partenaire', 'club']],
      ['Gabarits post et story', 'gabarits', 'a_venir', null, null, 'Aux couleurs de FLORE, prêts à publier', 10, ['exposant', 'partenaire', 'club', 'equipe']],
      ['Charte courte', 'charte', 'a_venir', null, null, 'Couleurs, typographie et usages du logo', 10, T]
    ];
    return L.map(function (x, i) {
      var apercu = x[1] === 'logos' ? x[4] : x[1] === 'dossiers' && x[2] === 'pret' ? 'https://espace.flore-festival.fr/presentation/pages/page-01.jpg' : null;
      return { id: 'demo-' + i, titre: x[0], categorie: x[1], statut: x[2], format: x[3], url: x[4], fichier: null, apercu: apercu, description: x[5], ordre: x[6],
               public_vise: x[7].slice(), credit: null, version: i === 4 ? 3 : 1, corbeille_le: null, cree_le: d, maj_le: d, maj_par: 'demo' };
    });
  }
  var D = {
    lister: async function () {
      if (enDemo()) { if (!memoire) memoire = demoDonnees(); return memoire.map(function (x) { return Object.assign({}, x, { public_vise: x.public_vise.slice() }); }); }
      var r = await api.client.from('mediatheque').select('*').order('ordre').order('cree_le').limit(500);
      if (r.error) throw r.error;
      return r.data || [];
    },
    inserer: async function (v) {
      if (enDemo()) { var x = Object.assign({ id: v.id || 'demo-' + Date.now(), version: 1, corbeille_le: null, cree_le: new Date().toISOString(), maj_le: new Date().toISOString() }, v); memoire.push(x); return x; }
      var r = await api.client.from('mediatheque').insert(v).select('id').single();
      if (r.error) throw r.error;
      return r.data;
    },
    maj: async function (id, v) {
      if (enDemo()) {
        var x = memoire.find(function (m) { return m.id === id; }); if (!x) throw new Error('Élément introuvable.');
        if (('url' in v && v.url !== x.url) || ('fichier' in v && v.fichier !== x.fichier)) x.version = (x.version || 1) + 1;
        Object.assign(x, v, { maj_le: new Date().toISOString() }); return x;
      }
      var r = await api.client.from('mediatheque').update(v).eq('id', id).select('id');
      if (r.error) throw r.error;
      if (!r.data || !r.data.length) throw new Error('Rien n\'a été enregistré : élément introuvable ou action réservée à l\'admin.');
      return r.data[0];
    },
    supprimer: async function (x) {
      if (enDemo()) { memoire = memoire.filter(function (m) { return m.id !== x.id; }); return; }
      var r = await api.client.from('mediatheque').delete().eq('id', x.id).select('id');
      if (r.error) throw r.error;
      if (!r.data || !r.data.length) throw new Error('Suppression refusée.');
      if (x.fichier) await api.client.storage.from('mediatheque').remove([x.fichier]).catch(function () {});
    },
    envoyer: async function (chemin, f) {
      if (enDemo()) return;
      var r = await api.client.storage.from('mediatheque').upload(chemin, f, { contentType: f.type, upsert: false });
      if (r.error) throw r.error;
    },
    retirerFichier: async function (chemin) { if (!enDemo() && chemin) await api.client.storage.from('mediatheque').remove([chemin]).catch(function () {}); },
    lienFichier: async function (chemin) {
      if (enDemo()) throw new Error('Fichier indisponible en démonstration.');
      var r = await api.client.storage.from('mediatheque').createSignedUrl(chemin, 600);
      if (r.error) throw r.error;
      return r.data.signedUrl;
    }
  };
  function absente(e) { return /PGRST205|PGRST202|42P01/.test((e && e.code) || '') || /could not find the table|does not exist|schema cache/i.test((e && e.message) || ''); }

  // ------------------------------------------------------------ Écran
  function ecriture() { return enDemo() || !!(S.ctx && S.ctx.admin && !S.ctx.apercu); }
  function actifs() { return (S.items || []).filter(function (x) { return !x.corbeille_le; }); }
  function corbeille() { return (S.items || []).filter(function (x) { return x.corbeille_le; }); }
  function visibles() {
    var L = S.filtre === 'corbeille' ? corbeille() : actifs();
    if (S.filtre === 'pret') L = L.filter(function (x) { return x.statut === 'pret'; });
    if (S.filtre === 'a_venir') L = L.filter(function (x) { return x.statut !== 'pret'; });
    if (S.espace) L = L.filter(function (x) { return (x.public_vise || []).indexOf(S.espace) >= 0; });
    return L;
  }
  function trier(L) { return L.slice().sort(function (a, b) { return (a.ordre - b.ordre) || String(a.cree_le).localeCompare(String(b.cree_le)); }); }

  function vignette(x) {
    var sombre = /blanc/i.test(x.titre || '');
    if (x.apercu && SUR.test(x.apercu)) {
      var photo = ['dossiers', 'photos', 'affiche'].indexOf(x.categorie) >= 0;
      return '<div class="mt-vig' + (sombre ? ' mt-sombre' : '') + (photo ? ' mt-photo' : '') + '"><img src="' + esc(x.apercu) + '" alt="" loading="lazy"></div>';
    }
    // Fichier privé en image (affiche, photo) : aperçu par lien signé, posé après l'affichage
    if (x.fichier && /\.(png|jpe?g|webp)$/i.test(x.fichier)) return '<div class="mt-vig mt-photo" data-mt-signe="' + esc(x.fichier) + '"><img alt="" loading="lazy"></div>';
    if (x.statut !== 'pret') return '<div class="mt-vig mt-vig-avenir"><span>Bientôt</span></div>';
    return '<div class="mt-vig mt-vig-format' + (sombre ? ' mt-sombre' : '') + '"><span>' + esc((x.format || 'Fichier').slice(0, 6)) + '</span></div>';
  }
  // Visionneuse (20/12/2026) : la vignette et la source ouvrent le fichier en grand dans la page, jamais un nouvel onglet
  function voyable(x) { return !!(x.fichier || (x.url && SUR.test(x.url)) || (x.apercu && SUR.test(x.apercu))); }
  function voir(x) {
    if (!window.FLORE_UI || !FLORE_UI.visionneuse) return;
    // Même ordre que l'écran : les vignettes cliquables, de haut en bas
    var vus = {}, L = Array.prototype.map.call(document.querySelectorAll('#mt-vue .mt-vig-b'), function (b) { return trouver(b.getAttribute('data-id')); })
      .filter(function (y) { if (!y || vus[y.id]) return false; vus[y.id] = 1; return true; });
    if (L.indexOf(x) < 0) L = [x];
    FLORE_UI.visionneuse.ouvrir({ titre: 'Médiathèque', index: Math.max(0, L.indexOf(x)), elements: L.map(function (y) {
      var adr = y.fichier || (y.url && SUR.test(y.url) ? y.url : y.apercu);
      return { titre: y.titre || 'Fichier', sous: [y.format, 'v' + (y.version || 1), y.credit ? 'Crédit : ' + y.credit : ''].filter(Boolean).join(' · '),
        format: '', nom: String(adr).split('?')[0].split('/').pop(),
        url: function () { return y.fichier ? D.lienFichier(y.fichier) : adr; } };
    }) });
  }
  function source(x) {
    if (x.fichier) return '<button type="button" class="ui-btn-lien mt-src" data-mt="voir-fichier" data-id="' + esc(x.id) + '">Fichier privé</button>';
    if (x.url && SUR.test(x.url)) return '<button type="button" class="ui-btn-lien mt-src" data-mt="voir" data-id="' + esc(x.id) + '" title="' + esc(x.url) + '">' + esc(x.url.replace(/^https:\/\//, '').replace(/^([^/]+).*\/([^/]+)$/, '$1/…/$2')) + '</button>';
    return '<span class="mt-src mt-src-vide">Aucun fichier</span>';
  }
  function carte(x, i, n, w) {
    var corb = !!x.corbeille_le;
    var info = [x.format, 'v' + (x.version || 1), x.credit ? 'Crédit : ' + x.credit : ''].filter(Boolean).join(' · ');
    var esp = '<div class="mt-esp" role="group" aria-label="Espaces qui voient « ' + esc(x.titre) + ' »">' + ESP.map(function (e) {
      var on = (x.public_vise || []).indexOf(e[0]) >= 0;
      return '<label class="mt-case' + (on ? ' on' : '') + '"><input type="checkbox" data-mt-esp="' + e[0] + '" data-id="' + esc(x.id) + '"' + (on ? ' checked' : '') + (w && !corb ? '' : ' disabled') + '><span>' + e[1] + '</span></label>';
    }).join('') + '</div>';
    var act = '';
    if (w && !corb) act = '<div class="mt-act">' +
      '<button type="button" class="ui-btn ui-btn-petit ui-btn-icone" data-mt="monter" data-id="' + esc(x.id) + '"' + (i === 0 ? ' disabled' : '') + ' aria-label="Monter ' + esc(x.titre) + '" title="Monter">↑</button>' +
      '<button type="button" class="ui-btn ui-btn-petit ui-btn-icone" data-mt="descendre" data-id="' + esc(x.id) + '"' + (i === n - 1 ? ' disabled' : '') + ' aria-label="Descendre ' + esc(x.titre) + '" title="Descendre">↓</button>' +
      '<button type="button" class="ui-btn ui-btn-petit" data-mt="modifier" data-id="' + esc(x.id) + '">Modifier</button>' +
      '<button type="button" class="ui-btn ui-btn-petit" data-mt="modifier" data-id="' + esc(x.id) + '" title="Déposer un nouveau fichier à la place">Remplacer</button>' +
      '<button type="button" class="ui-btn ui-btn-petit ui-btn-danger" data-mt="corbeille" data-id="' + esc(x.id) + '" title="Va dans la corbeille : récupérable">Supprimer</button></div>';
    if (w && corb) act = '<div class="mt-act"><button type="button" class="ui-btn ui-btn-petit ui-btn-principal" data-mt="restaurer" data-id="' + esc(x.id) + '">Restaurer</button>' +
      '<button type="button" class="ui-btn ui-btn-petit ui-btn-danger" data-mt="supprimer" data-id="' + esc(x.id) + '">Supprimer</button></div>';
    return '<article class="mt-carte' + (x.statut === 'pret' ? ' mt-pret' : ' mt-avenir') + '">' + (voyable(x) ? '<button type="button" class="mt-vig-b" data-mt="voir" data-id="' + esc(x.id) + '" aria-label="Voir ' + esc(x.titre) + ' en grand">' + vignette(x) + '</button>' : vignette(x)) +
      '<div class="mt-corps"><div class="mt-tete"><b>' + esc(x.titre) + '</b>' +
      (x.statut === 'pret' ? '<span class="ui-badge ui-badge-valide">Prêt</span>' : '<span class="ui-badge ui-badge-en-attente">À venir</span>') + '</div>' +
      (x.description ? '<p class="mt-desc">' + esc(x.description) + '</p>' : '') +
      '<p class="mt-info">' + esc(info) + ' · ' + source(x) + '</p>' + esp + '</div>' + act + '</article>';
  }

  function rendre() {
    var v = $('#mt-vue'); if (!v) return;
    var w = ecriture();
    if (S.absente) {
      v.innerHTML = tete(false) + '<div class="ui-etat"><p><b>La Médiathèque attend sa migration.</b> Le kit presse et les kits des espaces restent comme avant d\'ici là.</p></div>';
      return;
    }
    var A = actifs(), nP = A.filter(function (x) { return x.statut === 'pret'; }).length, nC = corbeille().length;
    var h = tete(w);
    h += '<div class="mt-chiffres"><div><b>' + nP + '</b><span>prêt' + (nP > 1 ? 's' : '') + '</span></div><div><b>' + (A.length - nP) + '</b><span>à venir</span></div>' +
      ESP.map(function (e) { var n = A.filter(function (x) { return x.statut === 'pret' && (x.public_vise || []).indexOf(e[0]) >= 0; }).length; return '<div><b>' + n + '</b><span>' + e[1].toLowerCase() + '</span></div>'; }).join('') + '</div>';
    h += '<div class="mt-filtres"><div class="mt-pills" role="group" aria-label="Filtrer">' +
      [['tous', 'Tous', A.length], ['pret', 'Prêts', nP], ['a_venir', 'À venir', A.length - nP], ['corbeille', 'Corbeille', nC]].map(function (f) {
        return '<button type="button" class="mt-pill' + (S.filtre === f[0] ? ' on' : '') + '" data-mt-filtre="' + f[0] + '" aria-pressed="' + (S.filtre === f[0]) + '">' + f[1] + ' <span>' + f[2] + '</span></button>';
      }).join('') + '</div>' +
      '<label class="mt-vu">Vu par <select data-mt-espace><option value="">tous les espaces</option>' + ESP.map(function (e) { return '<option value="' + e[0] + '"' + (S.espace === e[0] ? ' selected' : '') + '>' + e[1] + '</option>'; }).join('') + '</select></label></div>';
    var L = visibles();
    if (S.filtre === 'corbeille') {
      h += L.length ? '<p class="mt-aide">Restaurer remet l\'élément dans les espaces. Supprimer est définitif.</p><div class="mt-grille">' + trier(L).map(function (x, i, T) { return carte(x, i, T.length, w); }).join('') + '</div>'
        : '<div class="ui-etat"><p>Corbeille vide.</p></div>';
    } else {
      var blocs = CAT.map(function (c) {
        var T = trier(L.filter(function (x) { return x.categorie === c[0]; }));
        if (!T.length) return '';
        return '<section class="mt-cat"><h2>' + c[1] + ' <span>' + T.length + '</span></h2><div class="mt-grille">' + T.map(function (x, i) { return carte(x, i, T.length, w); }).join('') + '</div></section>';
      }).join('');
      h += blocs || '<div class="ui-etat"><p>Aucun élément pour ce filtre.</p></div>';
    }
    v.innerHTML = h;
    Array.prototype.forEach.call(v.querySelectorAll('[data-mt-signe]'), function (z) {
      D.lienFichier(z.getAttribute('data-mt-signe')).then(function (u) { var i = z.querySelector('img'); if (i && SUR.test(u)) i.src = u; }, function () { /* aperçu facultatif */ });
    });
  }
  function tete(w) {
    return '<div class="titre-vue mt-titre"><div><h1>Médiathèque</h1><p>Rangé une fois ici, affiché dans chaque espace coché.</p></div>' +
      (w ? '<button type="button" class="ui-btn ui-btn-principal" data-mt="ajouter">Ajouter un élément</button>' : '') + '</div>';
  }

  // ------------------------------------------------------------ Formulaire (panneau)
  function nomFichier(n) {
    var p = String(n || 'fichier').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '');
    return (p || 'fichier').slice(-120);
  }
  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) { var r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); });
  }
  function formulaire(x) {
    var n = !x; x = x || { categorie: 'logos', statut: 'pret', public_vise: ESP.map(function (e) { return e[0]; }) };
    var srcFichier = !!x.fichier;
    var f = document.createElement('form'); f.className = 'mt-form'; f.noValidate = true;
    f.innerHTML =
      '<label>Titre<input name="titre" maxlength="120" required value="' + esc(x.titre || '') + '" placeholder="Logo FLORE noir"></label>' +
      '<div class="mt-deux"><label>Catégorie<select name="categorie">' + CAT.map(function (c) { return '<option value="' + c[0] + '"' + (x.categorie === c[0] ? ' selected' : '') + '>' + c[1] + '</option>'; }).join('') + '</select></label>' +
      '<label>Format<input name="format" maxlength="40" value="' + esc(x.format || '') + '" placeholder="PDF, PNG, SVG…"></label></div>' +
      '<fieldset class="mt-statut"><legend>Statut</legend><label><input type="radio" name="statut" value="pret"' + (x.statut === 'pret' ? ' checked' : '') + '> Prêt</label>' +
      '<label><input type="radio" name="statut" value="a_venir"' + (x.statut !== 'pret' ? ' checked' : '') + '> À venir <small>(titre seul, « Bientôt »)</small></label></fieldset>' +
      '<fieldset class="mt-source"><legend>Fichier</legend><div class="mt-pills" role="group">' +
      '<button type="button" class="mt-pill' + (srcFichier ? '' : ' on') + '" data-src="lien" aria-pressed="' + !srcFichier + '">Lien (CDN Bunny ou https)</button>' +
      '<button type="button" class="mt-pill' + (srcFichier ? ' on' : '') + '" data-src="fichier" aria-pressed="' + srcFichier + '">Déposer un fichier</button></div>' +
      '<label class="mt-src-lien"' + (srcFichier ? ' hidden' : '') + '>Lien<input name="url" type="url" maxlength="500" value="' + esc(x.url || '') + '" placeholder="https://enjoylife.b-cdn.net/Flore/…"></label>' +
      '<label class="mt-src-fichier"' + (srcFichier ? '' : ' hidden') + '>' + (x.fichier ? 'Remplacer le fichier <small>(actuel : ' + esc(x.fichier.split('/').pop()) + ')</small>' : 'Fichier <small>PDF, PNG, JPG, WebP ou ZIP, 50 Mo</small>') +
      '<input name="fichier" type="file" accept="' + TYPES.join(',') + '"></label></fieldset>' +
      '<label>Aperçu <small>(lien d\'une image, facultatif)</small><input name="apercu" type="url" maxlength="500" value="' + esc(x.apercu || '') + '" placeholder="https://…/apercu.jpg"></label>' +
      '<label>Description courte<input name="description" maxlength="300" value="' + esc(x.description || '') + '" placeholder="Pour les fonds clairs"></label>' +
      '<label>Crédit photo <small>(facultatif)</small><input name="credit" maxlength="120" value="' + esc(x.credit || '') + '"></label>' +
      '<fieldset class="mt-esp-f"><legend>Visible dans</legend>' + ESP.map(function (e) {
        return '<label class="mt-case' + ((x.public_vise || []).indexOf(e[0]) >= 0 ? ' on' : '') + '"><input type="checkbox" name="esp" value="' + e[0] + '"' + ((x.public_vise || []).indexOf(e[0]) >= 0 ? ' checked' : '') + '><span>' + e[1] + '</span></label>';
      }).join('') + '</fieldset>' +
      '<p class="mt-msg" role="alert" hidden></p>' +
      '<div class="mt-pied"><button type="submit" class="ui-btn ui-btn-principal">' + (n ? 'Ajouter' : 'Enregistrer') + '</button><button type="button" class="ui-btn" data-mt="fermer">Annuler</button></div>';
    var mode = srcFichier ? 'fichier' : 'lien';
    f.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-src]');
      if (b) {
        mode = b.getAttribute('data-src');
        f.querySelectorAll('[data-src]').forEach(function (y) { var on = y === b; y.classList.toggle('on', on); y.setAttribute('aria-pressed', on); });
        f.querySelector('.mt-src-lien').hidden = mode !== 'lien'; f.querySelector('.mt-src-fichier').hidden = mode !== 'fichier';
        return;
      }
      if (ev.target.closest('[data-mt="fermer"]')) UI.panneau.fermer();
    });
    f.addEventListener('change', function (ev) { var c = ev.target.closest('.mt-case input'); if (c) c.parentNode.classList.toggle('on', c.checked); });
    f.addEventListener('submit', function (ev) { ev.preventDefault(); enregistrer(f, x, n, mode); });
    UI.panneau.ouvrir({ titre: n ? 'Ajouter à la médiathèque' : 'Modifier « ' + x.titre + ' »', contenu: f });
    setTimeout(function () { var t = f.querySelector('[name="titre"]'); if (t) t.focus(); }, 30);
  }
  function msg(f, t) { var m = f.querySelector('.mt-msg'); m.textContent = t; m.hidden = !t; }
  async function enregistrer(f, x, nouveau, mode) {
    var titre = f.titre.value.trim(), url = f.url.value.trim(), apercu = f.apercu.value.trim(), fic = f.fichier.files[0] || null;
    var statut = f.querySelector('[name="statut"]:checked').value, esp = Array.prototype.map.call(f.querySelectorAll('[name="esp"]:checked'), function (c) { return c.value; });
    if (!titre) return msg(f, 'Le titre manque.');
    if (/[<>]/.test(titre + f.description.value + f.format.value + f.credit.value)) return msg(f, 'Les signes < et > ne sont pas acceptés.');
    if (mode === 'lien' && url && !SUR.test(url)) return msg(f, 'Le lien doit commencer par https://');
    if (apercu && !SUR.test(apercu)) return msg(f, 'L\'aperçu doit commencer par https://');
    if (fic && TYPES.indexOf(fic.type) < 0) return msg(f, 'Fichier refusé : PDF, PNG, JPG, WebP ou ZIP. Un SVG passe par un lien du CDN.');
    if (fic && fic.size > 50 * 1024 * 1024) return msg(f, 'Fichier trop lourd : 50 Mo au plus.');
    var aFichier = mode === 'fichier' ? !!(fic || x.fichier) : !!url;
    if (statut === 'pret' && !aFichier) return msg(f, 'Un élément prêt a besoin d\'un lien ou d\'un fichier. Sinon, choisissez « À venir ».');
    msg(f, '');
    var b = f.querySelector('[type="submit"]'); b.disabled = true; b.textContent = fic ? 'Envoi du fichier…' : 'Enregistrement…';
    var id = nouveau ? uuid() : x.id, chemin = null;
    var v = { titre: titre, categorie: f.categorie.value, format: f.format.value.trim() || null, apercu: apercu || null, description: f.description.value.trim() || null,
              credit: f.credit.value.trim() || null, statut: statut, public_vise: esp };
    try {
      if (mode === 'fichier' && fic) {
        chemin = 'elements/' + id + '/' + Date.now().toString(36) + '-' + nomFichier(fic.name);
        await D.envoyer(chemin, fic);
        v.fichier = chemin; v.url = null;
        if (!v.format) v.format = (fic.name.split('.').pop() || '').toUpperCase().slice(0, 10) || null;
      } else if (mode === 'lien') { v.url = url || null; v.fichier = null; }
      if (nouveau) {
        var ordre = actifs().filter(function (y) { return y.categorie === v.categorie; }).reduce(function (m, y) { return Math.max(m, y.ordre || 0); }, 0) + 10;
        v.id = id; v.ordre = ordre;
        await D.inserer(v);
      } else {
        await D.maj(x.id, v);
        if (x.fichier && x.fichier !== v.fichier && 'fichier' in v) D.retirerFichier(x.fichier);
      }
      UI.panneau.fermer();
      toast(nouveau ? 'Ajouté à la médiathèque.' : 'Enregistré. Les espaces cochés le voient tout de suite.', 'ok');
      await recharger();
    } catch (e) {
      if (chemin) D.retirerFichier(chemin);
      b.disabled = false; b.textContent = nouveau ? 'Ajouter' : 'Enregistrer';
      msg(f, erreurTexte(e));
    }
  }

  // ------------------------------------------------------------ Actions
  function trouver(id) { return (S.items || []).find(function (x) { return x.id === id; }); }
  async function agir(promesse, ok) {
    try { await promesse; if (ok) toast(ok, 'ok'); }
    catch (e) { toast('Impossible : ' + erreurTexte(e), 'erreur'); }
    await recharger();
  }
  async function deplacer(x, sens) {
    var T = trier(actifs().filter(function (y) { return y.categorie === x.categorie; })), i = T.indexOf(x), j = i + sens;
    if (i < 0 || j < 0 || j >= T.length) return;
    T.splice(j, 0, T.splice(i, 1)[0]);
    var maj = [];
    T.forEach(function (y, k) { var o = (k + 1) * 10; if (y.ordre !== o) maj.push(D.maj(y.id, { ordre: o })); });
    await agir(Promise.all(maj), null);
  }
  async function basculerEspace(x, e, on) {
    var L = (x.public_vise || []).filter(function (y) { return y !== e; }); if (on) L.push(e);
    await agir(D.maj(x.id, { public_vise: L }), on ? 'Visible dans l\'espace ' + (ESP.find(function (y) { return y[0] === e; }) || [0, e])[1].toLowerCase() + '.' : 'Retiré de cet espace.');
  }
  function lier() {
    var v = $('#mt-vue'); if (!v || v.dataset.lie) return; v.dataset.lie = '1';
    v.addEventListener('click', async function (ev) {
      var fl = ev.target.closest('[data-mt-filtre]'); if (fl) { S.filtre = fl.getAttribute('data-mt-filtre'); rendre(); return; }
      var b = ev.target.closest('[data-mt]'); if (!b) return;
      var a = b.getAttribute('data-mt'), x = trouver(b.getAttribute('data-id'));
      if (a === 'ajouter') return formulaire(null);
      if (!x) return;
      if (a === 'modifier') return formulaire(x);
      if (a === 'monter' || a === 'descendre') { b.disabled = true; return deplacer(x, a === 'monter' ? -1 : 1); }
      if (a === 'corbeille') return agir(D.maj(x.id, { corbeille_le: new Date().toISOString() }), 'Dans la corbeille : retiré de tous les espaces.');
      if (a === 'restaurer') return agir(D.maj(x.id, { corbeille_le: null }), 'Restauré.');
      if (a === 'supprimer') {
        var ok = await UI.confirmer(b, { texte: 'Supprimer « ' + x.titre + ' » pour de bon ?', consequence: x.fichier ? 'Le fichier déposé est effacé aussi. Irréversible.' : 'Irréversible. Le fichier du CDN, lui, reste en place.', danger: true, ok: 'Supprimer' });
        if (ok) agir(D.supprimer(x), 'Supprimé.');
        return;
      }
      if (a === 'voir-fichier' || a === 'voir') {
        if (window.FLORE_UI && FLORE_UI.visionneuse) return voir(x);
        try { window.open(x.fichier ? await D.lienFichier(x.fichier) : x.url, '_blank', 'noopener'); } catch (e) { toast('Impossible : ' + erreurTexte(e), 'erreur'); }
      }
    });
    v.addEventListener('change', function (ev) {
      var s = ev.target.closest('[data-mt-espace]'); if (s) { S.espace = s.value; rendre(); return; }
      var c = ev.target.closest('[data-mt-esp]'); if (!c) return;
      var x = trouver(c.getAttribute('data-id')); if (x) { c.disabled = true; basculerEspace(x, c.getAttribute('data-mt-esp'), c.checked); }
    });
  }

  async function recharger() {
    try { S.items = await D.lister(); S.absente = false; }
    catch (e) { if (absente(e)) S.absente = true; else toast('Lecture impossible : ' + erreurTexte(e), 'erreur'); }
    if (S.ouverte) rendre();
  }
  async function ouvrir(reste, ctx) {
    if (ctx) S.ctx = ctx;
    S.ouverte = true; window.scrollTo(0, 0);
    $('#vue').innerHTML = '<div id="mt-vue" class="mt-vue"></div>';
    lier();
    var v = $('#mt-vue'); if (UI && UI.squelette) UI.squelette(v, 4); else v.textContent = 'Chargement…';
    try { S.items = await D.lister(); S.absente = false; }
    catch (e) {
      if (absente(e)) { S.absente = true; rendre(); return; }
      if (UI && UI.erreurBloc) UI.erreurBloc(v, { texte: 'Impossible de lire la médiathèque. ' + erreurTexte(e), reessayer: function () { ouvrir(); } });
      return;
    }
    rendre();
  }

  window.QG_MEDIATHEQUE = {
    ouvrir: ouvrir,
    quitter: function () { S.ouverte = false; },
    reinitialiser: function () { S.ouverte = false; S.items = null; S.filtre = 'tous'; S.espace = ''; }
  };
})();
