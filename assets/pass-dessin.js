/* FLORE · Le dessin du pass (assets/pass-dessin.js et pass-dessin.css), le même partout : Dashboard, téléphone, impression.
   Les deux fichiers sont identiques dans les dépôts flore-qg et flore-exposants. Aucune requête, aucune donnée ici.
   FLORE_PASS.html(p, { face: 'recto' | 'verso', qr: true, trou: true }) rend une face ; la largeur suit le conteneur.
   p = { prenom, nom, type, equipe (code), equipe_nom, poste, lieu, services: [{ jour, debut, fin, nom, lieu }],
         zones: ['Public', …], code: '7F3A21C9', chef: { prenom, telephone, canal }, repas, statut: '' | 'sur_place', arrive: '9 h 52' } */
(function () {
  'use strict';
  // Les neuf équipes : le code de la base, le nom affiché, la couleur du pass et celle du texte posé dessus
  var EQUIPES = {
    regie: ['Direction et régie', '#0E1E3D', '#FFFFFF'],
    accueil: ['Accueil et public', '#2E7FB8', '#FFFFFF'],
    scene: ['Artistes', '#5C4E92', '#FFFFFF'],
    restauration: ['Bars', '#F4EE34', '#0E1E3D'],
    exposants: ['Exposants et partenaires', '#92A824', '#0E1E3D'],
    hygiene: ['Hygiène et contrôles', '#1E7A38', '#FFFFFF'],
    proprete: ['Propreté', '#4DA9DF', '#0E1E3D'],
    logistique: ['Technique, logistique et déco', '#15395B', '#FFFFFF'],
    benevoles: ['Bénévoles et repas', '#F2A7BB', '#0E1E3D']
  };
  // Anciens codes encore présents dans la base : fondus dans une des neuf équipes
  var FONDUES = { catering: 'benevoles', causeries: 'exposants', prevention: 'exposants' };
  var ZONES = {
    public: ['Public', '#3A8F5C', '#FFFFFF'], backstage: ['Backstage et loges', '#9B3D5A', '#FFFFFF'],
    scene: ['Scène et régie', '#C9971C', '#0E1E3D'], montage: ['Montage et exposants', '#5A6B7B', '#FFFFFF']
  };
  var TYPES = { benevole: 'Bénévole', equipe: 'Équipe', artiste: 'Artiste', exposant: 'Exposant' };
  // Largeur des lettres de la police de titre (en em) : le prénom remplit toujours la largeur sans déborder
  var LARGEURS = { a: .67, b: .56, c: .531, d: .57, e: .502, f: .49, g: .57, h: .556, i: .274, j: .5, k: .6, l: .477, m: .69, n: .561, o: .551, p: .55, q: .57, r: .561, s: .531, t: .524, u: .549, v: .586, w: .789, x: .6, y: .58, z: .52, '-': .35, ' ': .21 };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sansAccent(s) { try { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, ''); } catch (e) { return String(s || ''); } }
  function equipe(code) { var c = FONDUES[code] || code; return EQUIPES[c] ? { code: c, nom: EQUIPES[c][0], couleur: EQUIPES[c][1], encre: EQUIPES[c][2] } : { code: '', nom: 'Équipe à venir', couleur: '#E7E5DD', encre: '#0E1E3D' }; }
  function zone(z) {
    if (ZONES[z]) return { nom: ZONES[z][0], couleur: ZONES[z][1], encre: ZONES[z][2] };
    for (var k in ZONES) if (ZONES[k][0] === z) return { nom: z, couleur: ZONES[k][1], encre: ZONES[k][2] };
    return { nom: z, couleur: '#5A6B7B', encre: '#FFFFFF' };
  }
  // « 16:30:00 » devient « 16 h 30 », « 00:00 » devient « minuit »
  function heure(t) { var m = /^(\d{1,2}):(\d{2})/.exec(String(t || '')); if (!m) return String(t || ''); var h = Number(m[1]); if ((h === 0 || h === 24) && m[2] === '00') return 'minuit'; return h + '\u00a0h' + (m[2] === '00' ? '' : '\u00a0' + m[2]); }
  function plage(s) { return heure(s.debut) + ' à ' + heure(s.fin); }
  function minutes(t) { var m = /^(\d{1,2}):(\d{2})/.exec(String(t || '')); return m ? Number(m[1]) * 60 + Number(m[2]) : 0; }
  var JOURS = { vendredi: ['Vendredi 16 avril', 0], samedi: ['Samedi 17 avril', 1], dimanche: ['Dimanche 18 avril', 2] };
  function ranger(L) { return (L || []).slice().sort(function (a, b) { return ((JOURS[a.jour] || [0, 9])[1] - (JOURS[b.jour] || [0, 9])[1]) || minutes(a.debut) - minutes(b.debut); }); }

  var FRAPPE = { '&': '1', 'é': '2', '"': '3', "'": '4', '(': '5', '§': '6', '-': '6', 'è': '7', '!': '8', '_': '8', 'ç': '9', 'à': '0', 'É': '2', 'È': '7', 'Ç': '9', 'À': '0', q: 'A', Q: 'A' };
  // Le code : les 8 premiers caractères de l'accréditation. On accepte aussi l'adresse du QR ou l'identifiant entier.
  function code(id) { return String(id || '').replace(/[^0-9a-fA-F]/g, '').slice(0, 8).toUpperCase(); }
  function lireCode(texte) {
    var t = String(texte || '').trim();
    var m = /\/p\/([0-9a-fA-F]{8})\b/.exec(t) || /^([0-9a-fA-F]{8})$/.exec(t.replace(/[\s-]/g, '')) || /^([0-9a-fA-F]{8})-[0-9a-fA-F]{4}-/.exec(t);
    if (m) return m[1].toUpperCase();
    // Lecteur USB réglé en anglais sur un Mac en français : « 7F3A21C9 » arrive en « èF"Qé&Cç ». On remet les huit derniers signes à l'endroit.
    var f = t.slice(-8), r = f.split('').map(function (c) { return FRAPPE[c] || c; }).join('');
    return f.length === 8 && /[&é"'(§\-è_!çàq]/i.test(f) && /^[0-9A-F]{8}$/i.test(r) ? r.toUpperCase() : '';
  }
  function url(c) { return 'https://admin.flore-festival.fr/p/' + code(c); }

  function qrSVG(texte) {
    if (!window.FLORE_QR) return '<span class="fp-qr-absent">Code à taper :</span>';
    var q = window.FLORE_QR.matrice(texte), n = q.taille, d = '';
    for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) {
      if (!q.modules[y][x]) continue;
      var l = 1; while (x + l < n && q.modules[y][x + l]) l++;
      d += 'M' + x + ' ' + y + 'h' + l + 'v1h-' + l + 'z'; x += l - 1;
    }
    return '<svg viewBox="-2 -2 ' + (n + 4) + ' ' + (n + 4) + '" shape-rendering="crispEdges" aria-hidden="true"><path d="' + d + '" fill="#0E1E3D"/></svg>';
  }
  function tailleNom(prenom) {
    var l = 0; sansAccent(prenom).toLowerCase().split('').forEach(function (c) { l += LARGEURS[c] || .56; });
    return Math.max(1.7, Math.min(6.2, 17 / Math.max(l, .1)));
  }

  // « Bar du Hall A, jour » : les heures sont écrites à côté, le pass garde « Bar du Hall A »
  function court(nom, max) { var n = String(nom || '').replace(/,\s*(jour J|jour|soir)$/i, ''); return max && n.length > max ? n.replace(/,[^,]*$/, '') : n; }

  function recto(p, o) {
    var e = equipe(p.equipe), L = ranger(p.services), s0 = L[0], z = (p.zones || []).map(zone);
    var poste = (L.length < 2 && p.poste) || (s0 && court(s0.nom)) || p.poste || '', lieu = p.lieu || (s0 && s0.lieu) || '', vus = L.length > 3 ? L.slice(0, 2) : L;
    return '<div class="fp-haut">' + (o.trou === false ? '' : '<i class="fp-trou"></i>') +
        '<div class="fp-ligne"><span class="fp-logo" role="img" aria-label="FLORE"></span><span class="fp-type">' + esc(TYPES[p.type] || 'Bénévole') + '<br>' + (p.statut === 'sur_place' ? '<em>Sur place' + (p.arrive ? ' ' + esc(p.arrive) : '') + '</em>' : '17 avril 2027') + '</span></div>' +
        '<div class="fp-qui"><b style="font-size:' + tailleNom(p.prenom).toFixed(2) + 'em">' + esc(p.prenom || '') + '</b>' + (p.nom ? '<span>' + esc(p.nom) + '</span>' : '') + '</div>' +
        '<div class="fp-equipe">' + esc(p.equipe_nom && e.code ? e.nom : (p.equipe_nom || e.nom)) + '</div>' +
      '</div>' +
      // Un seul moment : en grand. Deux ou trois : la même taille pour tous, aucun n'est caché. Au-delà, la suite est au dos.
      '<div class="fp-bas">' +
        (L.length > 1 ? '<ul class="fp-moments' + (L.length === 3 ? ' fp-moments-3' : '') + '">' + vus.map(function (s) { var j = (JOURS[s.jour] || [s.jour])[0].split(' '); return '<li><small>' + esc(j[0]) + '</small><div><b>' + plage(s) + '</b><span>' + esc(court(s.nom, 30)) + '</span></div></li>'; }).join('') + '</ul>' + (L.length > 3 ? '<div class="fp-suite">Et ' + (L.length - 2) + ' autres moments, au dos</div>' : '')
          : s0 ? '<div class="fp-heure"><small>' + (JOURS[s0.jour] || [s0.jour])[0] + '</small><b>' + plage(s0) + '</b></div>' +
          '<div class="fp-poste' + (poste.length > 27 ? ' fp-poste-long' : '') + '"><b>' + esc(poste) + '</b>' + (lieu && lieu !== poste ? '<span>' + esc(lieu) + '</span>' : '') + '</div>'
          : '<div class="fp-poste"><b>' + esc(poste || (p.type === 'benevole' ? 'Poste à venir' : (p.role || ''))) + '</b>' + (lieu ? '<span>' + esc(lieu) + '</span>' : '') + '</div>') +
      '</div>' +
      '<div class="fp-zones' + (z.length > 3 ? ' fp-zones-4' : '') + '">' + (z.length ? z : [zone('public')]).map(function (x) { return '<span style="background:' + x.couleur + ';color:' + x.encre + '">' + esc(x.nom) + '</span>'; }).join('') + '</div>';
  }
  // Le dos : le code à montrer, la personne à prévenir (jamais son numéro : un pass se photographie), les repas,
  // puis seulement ce que le devant ne dit pas : les lieux dès deux moments, la liste entière au-delà de trois
  function verso(p, o) {
    var L = ranger(p.services), e = equipe(p.equipe), c = p.chef && p.chef.prenom ? [p.chef.prenom, p.chef.canal ? 'radio ' + String(p.chef.canal).toLowerCase() : ''].filter(Boolean) : null, seul = L.length < 2;
    function quand(s) { return (JOURS[s.jour] || [s.jour])[0].split(' ')[0] + ' ' + heure(s.debut); }
    function ligne(x) { return '<li><b>' + esc(x[0]) + '</b> ' + esc(x[1]) + '</li>'; }
    var lignes = [seul && c ? ['Ton contact', c.join(', ')] : null, p.repas ? ['Tes repas', p.repas] : null]
      .concat(L.length > 3 ? L.slice(0, 4).map(function (s) { return [quand(s), court(s.nom)]; }) : seul ? [] : L.filter(function (s) { return s.lieu && s.lieu !== s.nom; }).map(function (s) { return [quand(s), s.lieu]; }))
      .concat(p.urgence ? [['Urgence', p.urgence]] : []).filter(Boolean);
    return '<div class="fp-tete">' + (o.trou === false ? '' : '<i class="fp-trou"></i>') + '<b>' + esc([p.prenom, p.nom].filter(Boolean).join(' ')) + '</b><span>' + esc(e.code ? e.nom : '') + '</span></div>' +
      '<div class="fp-code' + (seul ? ' fp-code-seul' : '') + '">' + (o.qr === false ? '' : '<div class="fp-qr">' + qrSVG(url(p.code)) + '</div>') +
        '<div class="fp-dit"><b>' + esc(String(p.code || '').replace(/^(.{4})(.{4})$/, '$1 $2')) + '</b>' + (c && !seul ? '<p><small>Ton contact</small>' + c.map(esc).join('<br>') + '</p>' : '') + '</div></div>' +
      '<ul class="fp-infos">' + lignes.map(ligne).join('') + '</ul>';
  }

  // Une face du pass. La largeur est celle du conteneur ; tout le reste en découle (unités relatives).
  function html(p, o) {
    p = p || {}; o = o || {};
    var e = equipe(p.equipe), v = o.face === 'verso';
    var dit = 'Pass de ' + [p.prenom, p.nom].filter(Boolean).join(' ') + (e.code ? ', équipe ' + e.nom : '') + (v ? ', code ' + (p.code || '') : '');
    return '<div class="fp fp-' + (v ? 'verso' : 'recto') + (e.encre === '#FFFFFF' ? ' fp-clair' : '') + '" role="group" aria-label="' + esc(dit) + '" style="--fp-c:' + e.couleur + ';--fp-e:' + e.encre + '"><div class="fp-carte">' + (v ? verso(p, o) : recto(p, o)) + '</div></div>';
  }

  window.FLORE_PASS = { html: html, equipe: equipe, equipes: Object.keys(EQUIPES), zone: zone, zones: Object.keys(ZONES), code: code, lireCode: lireCode, url: url, heure: heure, plage: plage, court: court, ranger: ranger, jour: function (j) { return (JOURS[j] || [j])[0]; } };
})();
