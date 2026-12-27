// FLORE QG · Opérations jour J (rubrique « equipes ») : où se trouve chacun, sur quelle mission, à quelle heure, et qui
// est arrivé. Lit les tables communes (postes, affectations, personnes, equipes) ; place, retire et pointe par les
// fonctions de la base (equipes_affecter, equipes_retirer, benevole_pointer). Les droits sont tenus par la base :
// l'écran ne protège rien. Aucune donnée dans ce fichier.
(function () {
  'use strict';
  var api = window.FLORE_API, UI = window.FLORE_UI;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function toast(m, t) { if (UI && UI.toast) UI.toast(m, { type: t }); }

  var JOURS = [['vendredi', 'Montage', 'ven. 16 avril'], ['samedi', 'Jour J', 'sam. 17 avril'], ['dimanche', 'Démontage', 'dim. 18 avril']];
  var ESPACES = [['accueil', 'Accueil et entrée'], ['hall_a', 'Hall A'], ['hall_b', 'Hall B'], ['scene', 'Scène'], ['backstage', 'Coulisses et loges'],
                 ['auditorium', 'Auditorium'], ['parvis', 'Entrée 2'], ['parking', 'Parkings'], ['exterieur', 'Extérieur']];
  var TYPES = [['benevole', 'Bénévole'], ['comite', 'Comité'], ['bureau', 'Bureau'], ['pro', 'Prestataire']];
  function lib(liste, v) { for (var i = 0; i < liste.length; i++) if (liste[i][0] === v) return liste[i][1]; return v || ''; }
  function hm(t) { return t ? String(t).slice(0, 5) : ''; }
  function minutes(t) { var p = String(t).split(':'); return (+p[0]) * 60 + (+p[1]); }
  function couvre(po, t) { if (!t) return true; var x = minutes(t), d = minutes(po.debut), f = minutes(po.fin); return d < f ? (x >= d && x < f) : (x >= d || x < f); }

  var O = { ouverte: false, ctx: null, vue: 'espaces', jour: 'samedi', heure: '', equipe: '', q: '', postes: null, aff: [], pers: [], eq: [], tel: {} };
  function ecriture() { return !!(O.ctx && O.ctx.ecriture); }

  async function lire() {
    var c = api.client;
    var r = await Promise.all([
      c.from('postes').select('*').order('jour').order('debut').order('ordre').limit(2000),
      c.from('affectations').select('*').limit(5000),
      c.from('personnes').select('id,prenom,nom,type,statut,equipe_id,creneaux').eq('statut', 'accepte').order('prenom').limit(5000),
      c.from('equipes').select('id,nom,couleur,canal,responsable_id,ordre').order('ordre').limit(200)
    ]);
    r.forEach(function (x) { if (x.error) throw x.error; });
    O.postes = r[0].data || []; O.aff = r[1].data || []; O.pers = r[2].data || []; O.eq = r[3].data || [];
    O.tel = {};
    if (ecriture()) {   // coordonnées : seulement avec l'écriture (la base refuse sinon)
      var t = await c.from('personnes_coordonnees').select('personne_id,telephone').limit(5000);
      if (!t.error) (t.data || []).forEach(function (x) { if (x.telephone) O.tel[x.personne_id] = x.telephone; });
    }
  }
  function poste(id) { return (O.postes || []).filter(function (p) { return p.id === id; })[0]; }
  function personne(id) { return O.pers.filter(function (p) { return p.id === id; })[0]; }
  function equipe(id) { return O.eq.filter(function (e) { return e.id === id; })[0]; }
  function nomP(p) { return p ? [p.prenom, p.nom].filter(Boolean).join(' ') : 'Personne retirée'; }
  function affPoste(id) { return O.aff.filter(function (a) { return a.poste_id === id; }); }
  function postesJour() {
    return (O.postes || []).filter(function (p) { return p.jour === O.jour && couvre(p, O.heure) && (!O.equipe || p.equipe_id === O.equipe); });
  }

  // ---------- Vue ----------
  function rendre() {
    var z = document.getElementById('op-vue'); if (!z) return;
    var P = postesJour(), ids = {}, besoin = 0, places = 0, arrives = 0, cles = 0;
    P.forEach(function (p) { ids[p.id] = 1; besoin += p.besoin; var a = affPoste(p.id); places += a.length;
      arrives += a.filter(function (x) { return x.arrive_le; }).length; if (p.cle && a.length < p.besoin) cles++; });
    var gens = {}; O.aff.forEach(function (a) { if (ids[a.poste_id]) gens[a.personne_id] = 1; });
    var nbGens = Object.keys(gens).length, libres = O.pers.length - nbGens;
    var h = '<div class="titre-vue"><h1>Opérations jour J</h1></div>' +
      '<div class="op-jours" role="tablist" aria-label="Journée">' + JOURS.map(function (j) {
        return '<button role="tab" aria-selected="' + (O.jour === j[0]) + '" data-op="jour" data-v="' + j[0] + '"><b>' + j[1] + '</b><span>' + j[2] + '</span></button>'; }).join('') + '</div>' +
      '<div class="pr-chiffres">' +
      '<button data-op="vue" data-v="espaces"><span>Postes' + (O.heure ? ' à ' + O.heure : ' de la journée') + '</span><b>' + P.length + '</b>' + (cles ? '<small class="op-rouge">' + cles + ' poste' + (cles > 1 ? 's' : '') + ' clé' + (cles > 1 ? 's' : '') + ' incomplet' + (cles > 1 ? 's' : '') + '</small>' : '') + '</button>' +
      '<button data-op="vue" data-v="espaces"' + (besoin > places ? ' class="pr-alerte"' : '') + '><span>Places à pourvoir</span><b>' + Math.max(0, besoin - places) + '</b><small>' + places + ' sur ' + besoin + ' tenues</small></button>' +
      '<button data-op="vue" data-v="personnes"><span>Personnes placées</span><b>' + nbGens + '</b><small>' + libres + ' sans poste ce jour-là</small></button>' +
      '<button data-op="vue" data-v="pointage"><span>Arrivées pointées</span><b>' + arrives + '</b><small>sur ' + places + ' placées</small></button>' +
      '<button data-op="vue" data-v="equipes"><span>Équipes</span><b>' + O.eq.length + '</b><small>responsables et canaux radio</small></button></div>' +
      '<div class="pr-onglets" role="tablist">' + [['espaces', 'Par espace'], ['personnes', 'Par personne'], ['pointage', 'Pointage'], ['equipes', 'Équipes et radio']].map(function (o) {
        return '<button role="tab" aria-selected="' + (O.vue === o[0]) + '" data-op="vue" data-v="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div>' +
      '<div class="pr-barre">' +
      '<label class="op-heure">Qui est où à <select class="op-h" aria-label="Heure"><option value="">toute la journée</option>' +
      heures().map(function (t) { return '<option' + (O.heure === t ? ' selected' : '') + '>' + t + '</option>'; }).join('') + '</select></label>' +
      '<select class="op-eq" aria-label="Équipe"><option value="">Toutes les équipes</option>' + O.eq.map(function (e) { return '<option value="' + e.id + '"' + (O.equipe === e.id ? ' selected' : '') + '>' + esc(e.nom) + '</option>'; }).join('') + '</select>' +
      (O.vue === 'personnes' ? '<input type="search" class="pr-recherche op-q" placeholder="Rechercher une personne" value="' + esc(O.q) + '" aria-label="Rechercher une personne">' : '') +
      (ecriture() ? '<button class="ui-btn ui-btn-principal" data-op="nouveau">Ajouter une mission</button>' : '') + '</div>';
    if (O.vue === 'espaces') h += vueEspaces(P); else if (O.vue === 'personnes') h += vuePersonnes(); else if (O.vue === 'pointage') h += vuePointage(P); else h += vueEquipes();
    z.innerHTML = h;
  }
  function heures() { var L = []; for (var i = 6; i <= 23; i++) { L.push(String(i).padStart(2, '0') + ':00'); L.push(String(i).padStart(2, '0') + ':30'); } L.push('00:00', '01:00', '02:00'); return L; }

  function etatPoste(p) { var n = affPoste(p.id).length; return n >= p.besoin ? 'ok' : n ? 'partiel' : 'vide'; }
  function carte(p) {
    var a = affPoste(p.id), e = equipe(p.equipe_id), et = etatPoste(p);
    return '<button class="op-carte op-' + et + '" data-op="poste" data-id="' + p.id + '">' +
      '<span class="op-haut"><b>' + esc(p.nom) + '</b><i class="op-places">' + a.length + ' / ' + p.besoin + '</i></span>' +
      '<small>' + hm(p.debut) + ' à ' + hm(p.fin) + (p.lieu ? ' · ' + esc(p.lieu) : '') + '</small>' +
      (e ? '<small>' + esc(e.nom) + (e.canal ? ' · radio ' + esc(e.canal) : '') + '</small>' : '') +
      (p.cle ? '<em class="op-cle">Poste clé</em>' : '') +
      (a.length ? '<span class="op-gens">' + a.map(function (x) { var q = personne(x.personne_id);
        return '<span class="op-puce' + (x.arrive_le ? ' op-arrive' : '') + '" title="' + (x.arrive_le ? 'Arrivé' : 'Pas encore pointé') + '">' + esc(nomP(q)) + '</span>'; }).join('') + '</span>' : '<small class="op-rouge">Personne pour l\'instant</small>') +
      '</button>';
  }
  function vueEspaces(P) {
    if (!(O.postes || []).length) return '<p class="pr-vide">Aucune mission pour l\'instant. ' + (ecriture() ? 'Ajoute la première avec « Ajouter une mission ».' : '') + '</p>';
    if (!P.length) return '<p class="pr-vide">Aucune mission ' + (O.heure ? 'à ' + O.heure : 'ce jour-là') + (O.equipe ? ' pour cette équipe' : '') + '.</p>';
    var h = '<div class="op-espaces">';
    ESPACES.concat([['', 'Espace à préciser']]).forEach(function (s) {
      var L = P.filter(function (p) { return (p.espace || '') === s[0]; }); if (!L.length) return;
      var n = 0, b = 0; L.forEach(function (p) { n += affPoste(p.id).length; b += p.besoin; });
      h += '<section class="op-espace"><h2>' + s[1] + '<span>' + n + ' / ' + b + '</span></h2>' + L.map(carte).join('') + '</section>';
    });
    return h + '</div>';
  }
  function vuePersonnes() {
    var q = O.q.toLowerCase(), J = (O.postes || []).filter(function (p) { return p.jour === O.jour; }), jids = {};
    J.forEach(function (p) { jids[p.id] = p; });
    var L = O.pers.filter(function (p) { return (!O.equipe || p.equipe_id === O.equipe) && (!q || nomP(p).toLowerCase().indexOf(q) >= 0); });
    if (!O.pers.length) return '<p class="pr-vide">Aucune personne acceptée pour l\'instant (onglet Équipes).</p>';
    if (!L.length) return '<p class="pr-vide">Personne pour ce filtre.</p>';
    var h = '<div class="pr-table"><div class="pr-ligne pr-entete op-ligne-p"><span>Personne</span><span>Équipe</span><span>Missions ce jour-là</span><span>État</span></div>';
    L.sort(function (a, b) { return nbMissions(a.id, jids) - nbMissions(b.id, jids); }).forEach(function (p) {
      var M = O.aff.filter(function (a) { return a.personne_id === p.id && jids[a.poste_id]; }).sort(function (x, y) { return minutes(jids[x.poste_id].debut) - minutes(jids[y.poste_id].debut); });
      var ici = O.heure ? M.filter(function (a) { return couvre(jids[a.poste_id], O.heure); })[0] : null, e = equipe(p.equipe_id);
      var etat = !M.length ? '<i class="pr-statut op-s-libre">Sans poste</i>' : M.every(function (a) { return a.arrive_le; }) ? '<i class="pr-statut pr-s-interesse">Arrivé</i>' : '<i class="pr-statut pr-s-contacte">Placé</i>';
      h += '<button class="pr-ligne op-ligne-p" data-op="personne" data-id="' + p.id + '"><span><b>' + esc(nomP(p)) + '</b><small>' + lib(TYPES, p.type) + (O.tel[p.id] ? ' · ' + esc(O.tel[p.id]) : '') + '</small></span>' +
        '<span>' + (e ? esc(e.nom) : '<small>Aucune</small>') + '</span>' +
        '<span>' + (M.length ? M.map(function (a) { var po = jids[a.poste_id];
          return '<small' + (ici && ici.id === a.id ? ' class="op-ici"' : '') + '>' + hm(po.debut) + '-' + hm(po.fin) + ' · ' + esc(po.nom) + ' · ' + esc([lib(ESPACES, po.espace), po.lieu].filter(Boolean).join(', ') || 'lieu à préciser') + '</small>'; }).join('') : '<small>Disponible</small>') + '</span>' +
        '<span>' + etat + '</span></button>';
    });
    return h + '</div>';
  }
  function nbMissions(id, jids) { return O.aff.filter(function (a) { return a.personne_id === id && jids[a.poste_id]; }).length; }
  function vuePointage(P) {
    var L = []; P.forEach(function (p) { affPoste(p.id).forEach(function (a) { L.push({ a: a, p: p }); }); });
    L.sort(function (x, y) { return minutes(x.p.debut) - minutes(y.p.debut) || nomP(personne(x.a.personne_id)).localeCompare(nomP(personne(y.a.personne_id))); });
    if (!L.length) return '<p class="pr-vide">Personne n\'est placé ' + (O.heure ? 'à ' + O.heure : 'ce jour-là') + '.</p>';
    return '<div class="pr-table">' + L.map(function (x) { var q = personne(x.a.personne_id);
      return '<div class="op-pointe"><span><b>' + esc(nomP(q)) + '</b><small>' + hm(x.p.debut) + ' à ' + hm(x.p.fin) + ' · ' + esc(x.p.nom) + ' · ' + esc([lib(ESPACES, x.p.espace), x.p.lieu].filter(Boolean).join(', ')) + (O.tel[x.a.personne_id] ? ' · ' + esc(O.tel[x.a.personne_id]) : '') + '</small></span>' +
        (ecriture() ? '<button class="ui-btn ui-btn-petit ' + (x.a.arrive_le ? 'ui-btn-marine' : '') + '" data-op="pointer" data-id="' + x.a.id + '" data-v="' + (x.a.arrive_le ? '0' : '1') + '" aria-pressed="' + !!x.a.arrive_le + '">' + (x.a.arrive_le ? 'Arrivé à ' + new Date(x.a.arrive_le).toTimeString().slice(0, 5) : 'Pointer l\'arrivée') + '</button>'
          : '<small>' + (x.a.arrive_le ? 'Arrivé' : 'Pas encore arrivé') + '</small>') + '</div>'; }).join('') + '</div>';
  }
  function vueEquipes() {
    if (!O.eq.length) return '<p class="pr-vide">Aucune équipe.</p>';
    return '<div class="pr-cartes">' + O.eq.map(function (e) {
      var r = personne(e.responsable_id), P = (O.postes || []).filter(function (p) { return p.equipe_id === e.id && p.jour === O.jour; }), n = 0, b = 0;
      P.forEach(function (p) { n += affPoste(p.id).length; b += p.besoin; });
      return '<div class="pr-carte op-equipe"><b>' + esc(e.nom) + '</b><small>Responsable : ' + (r ? esc(nomP(r)) + (O.tel[r.id] ? ' · ' + esc(O.tel[r.id]) : '') : '<span class="op-rouge">à désigner</span>') + '</small>' +
        '<small>Canal radio : ' + (e.canal ? esc(e.canal) : 'à définir') + '</small><small>' + P.length + ' mission' + (P.length > 1 ? 's' : '') + ' · ' + n + ' / ' + b + ' places tenues</small></div>'; }).join('') + '</div>';
  }

  // ---------- Panneau mission ----------
  function champ(c, v) {
    var dis = ecriture() ? '' : ' disabled', val = v == null ? '' : v, id = 'op-c-' + c.n;
    var h = '<div class="ui-champ' + (c.large ? ' pr-large' : '') + '"><label for="' + id + '">' + c.l + (c.req ? ' *' : '') + '</label>';
    if (c.t === 'select') h += '<select id="' + id + '" name="' + c.n + '"' + dis + '>' + (c.vide ? '<option value="">' + c.vide + '</option>' : '') + c.o.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(val) === String(o[0]) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>';
    else if (c.t === 'area') h += '<textarea id="' + id + '" name="' + c.n + '" rows="' + (c.rows || 3) + '" maxlength="' + (c.max || 1000) + '"' + dis + '>' + esc(val) + '</textarea>';
    else h += '<input id="' + id + '" name="' + c.n + '" type="' + (c.t || 'text') + '"' + (c.max ? ' maxlength="' + c.max + '"' : '') + (c.min != null ? ' min="' + c.min + '"' : '') + (c.req ? ' required' : '') + (c.ph ? ' placeholder="' + esc(c.ph) + '"' : '') + ' value="' + esc(val) + '"' + dis + '>';
    return h + '</div>';
  }
  function champs() {
    return [{ n: 'nom', l: 'Mission', req: true, max: 160, large: true, ph: 'Contrôle des billets, entrée principale' },
      { n: 'equipe_id', l: 'Équipe', t: 'select', vide: 'Aucune', o: O.eq.map(function (e) { return [e.id, e.nom]; }) },
      { n: 'jour', l: 'Journée', t: 'select', o: JOURS.map(function (j) { return [j[0], j[1] + ' · ' + j[2]]; }) },
      { n: 'debut', l: 'Début', t: 'time', req: true }, { n: 'fin', l: 'Fin', t: 'time', req: true },
      { n: 'espace', l: 'Espace', t: 'select', vide: 'À préciser', o: ESPACES }, { n: 'lieu', l: 'Lieu précis', max: 160, ph: 'Entrée nord, table 2' },
      { n: 'besoin', l: 'Personnes nécessaires', t: 'number', min: 1, req: true }, { n: 'cle', l: 'Poste clé', t: 'select', o: [['false', 'Non'], ['true', 'Oui']] },
      { n: 'mission', l: 'Ce qu\'il y a à faire', t: 'area', rows: 3, max: 1000, large: true }, { n: 'materiel', l: 'Matériel', t: 'area', rows: 2, max: 500, large: true }];
  }
  function erreurTexte(e) {
    var m = String((e && (e.message || e.details)) || e || '');
    if (/row-level security|permission denied|Accès refusé/.test(m)) return 'Tu n\'as pas le droit de modifier les opérations.';
    if (/lieu_check/.test(m)) return 'Lieu précis : 160 caractères au plus.';
    return m || 'Enregistrement impossible.';
  }
  async function rpc(nom, args) { var r = await api.client.rpc(nom, args); if (r.error) throw r.error; return r.data; }

  function fichePoste(p) {
    var C = champs(), a = p ? affPoste(p.id) : [], el = document.createElement('div'); el.className = 'pr-fiche';
    var dispo = O.pers.filter(function (q) { return !a.some(function (x) { return x.personne_id === q.id; }); });
    var gens = p ? '<section class="pr-hist"><h3>Sur ce poste (' + a.length + ' / ' + p.besoin + ')</h3>' +
      (a.length ? '<ul class="op-liste">' + a.map(function (x) { var q = personne(x.personne_id);
        return '<li><span><b>' + esc(nomP(q)) + '</b><small>' + (q ? lib(TYPES, q.type) : '') + (O.tel[x.personne_id] ? ' · ' + esc(O.tel[x.personne_id]) : '') + (x.arrive_le ? ' · arrivé à ' + new Date(x.arrive_le).toTimeString().slice(0, 5) : '') + '</small></span>' +
          (ecriture() ? '<span><button type="button" class="ui-btn ui-btn-petit" data-pointer="' + x.id + '" data-v="' + (x.arrive_le ? '0' : '1') + '">' + (x.arrive_le ? 'Annuler l\'arrivée' : 'Arrivé') + '</button>' +
            '<button type="button" class="ui-btn ui-btn-lien ui-btn-petit" data-retirer="' + x.id + '">Retirer</button></span>' : '') + '</li>'; }).join('') + '</ul>' : '<p class="pr-vide">Personne pour l\'instant.</p>') +
      (ecriture() && a.length < p.besoin ? '<div class="op-placer"><select class="op-qui" aria-label="Personne à placer"><option value="">Choisir une personne</option>' +
        TYPES.map(function (t) { var L = dispo.filter(function (q) { return q.type === t[0]; }); return L.length ? '<optgroup label="' + t[1] + '">' + L.map(function (q) { return '<option value="' + q.id + '">' + esc(nomP(q)) + '</option>'; }).join('') + '</optgroup>' : ''; }).join('') +
        '</select><button type="button" class="ui-btn ui-btn-marine ui-btn-petit" data-placer>Placer</button></div>' : '') + '</section>' : '';
    el.innerHTML = '<form class="pr-form">' + C.map(function (c) { var v = p ? p[c.n] : { jour: O.jour, besoin: 1, cle: false, debut: '09:00', fin: '12:00' }[c.n];
        return champ(c, c.t === 'time' ? hm(v) : c.n === 'cle' ? String(!!v) : v); }).join('') +
      (ecriture() ? '<div class="pr-actions pr-large"><button class="ui-btn ui-btn-principal">Enregistrer</button>' + (p ? '<button type="button" class="ui-btn ui-btn-danger ui-btn-petit" data-suppr>Supprimer la mission</button>' : '') + '</div>' : '') + '</form>' + gens;
    UI.panneau.ouvrir({ titre: p ? p.nom : 'Nouveau poste', contenu: el });
    var form = el.querySelector('form');
    form.addEventListener('submit', async function (ev) {
      ev.preventDefault(); var b = form.querySelector('.ui-btn-principal'); b.disabled = true;
      try {
        var v = {}; C.forEach(function (c) { var x = form.elements[c.n].value.trim(); v[c.n] = x === '' ? null : x; });
        v.besoin = Math.round(Number(v.besoin)); if (!(v.besoin >= 1)) throw new Error('Au moins une personne nécessaire.');
        v.cle = v.cle === 'true';
        var c = api.client.from('postes'), r = p ? await c.update(v).eq('id', p.id).select().single() : await c.insert(v).select().single();
        if (r.error) throw r.error;
        toast(p ? 'Mission enregistrée.' : 'Mission ajoutée.'); await recharger(); fichePoste(poste(r.data.id));
      } catch (e) { b.disabled = false; toast(erreurTexte(e), 'erreur'); }
    });
    var s = el.querySelector('[data-suppr]');
    if (s) s.addEventListener('click', async function () {
      if (!(await UI.confirmer(s, { texte: 'Supprimer « ' + p.nom + ' » ?' + (a.length ? ' Les ' + a.length + ' personnes placées seront libérées.' : ''), danger: true, ok: 'Supprimer' }))) return;
      var r = await api.client.from('postes').delete().eq('id', p.id).select('id'); if (r.error) return toast(erreurTexte(r.error), 'erreur');
      if (!(r.data || []).length) return toast('Rien n\'a été supprimé : élément introuvable ou droits insuffisants.', 'erreur');
      toast('Mission supprimée.'); UI.panneau.fermer(); recharger();
    });
    // Qui est libre : la base croise le calendrier de chacun et ses autres missions (13/12)
    var sel = el.querySelector('.op-qui');
    if (sel && p) rpc('equipes_disponibles', { p_poste: p.id }).then(function (m) {
      if (!m) return;
      var G = [['dispo', 'Disponibles'], ['inconnu', 'Sans calendrier'], ['hors', 'Hors de leurs disponibilités'], ['occupe', 'Déjà sur une autre mission à ce moment']];
      sel.innerHTML = '<option value="">Choisir une personne</option>' + G.map(function (g) {
        var L = dispo.filter(function (q) { return m[q.id] === g[0]; });
        return L.length ? '<optgroup label="' + g[1] + ' (' + L.length + ')">' + L.map(function (q) { return '<option value="' + q.id + '"' + (g[0] === 'occupe' ? ' disabled' : '') + '>' + esc(nomP(q)) + ' · ' + lib(TYPES, q.type) + '</option>'; }).join('') + '</optgroup>' : '';
      }).join('');
    }).catch(function () { /* la liste simple reste */ });
    var pl = el.querySelector('[data-placer]');
    if (pl) pl.addEventListener('click', async function () {
      var qui = el.querySelector('.op-qui').value; if (!qui) return toast('Choisis une personne.', 'erreur');
      pl.disabled = true;
      try { var r = await rpc('equipes_affecter', { p_poste: p.id, p_personne: qui });
        toast(r && r.hors_creneaux ? 'Placé, mais hors de ses disponibilités : préviens-le.' : 'Placé.'); await recharger(); fichePoste(poste(p.id)); }
      catch (e) { pl.disabled = false; toast(erreurTexte(e), 'erreur'); }
    });
    el.querySelectorAll('[data-pointer]').forEach(function (b) { b.addEventListener('click', async function () {
      try { await rpc('benevole_pointer', { p_affectation: b.dataset.pointer, p_arrive: b.dataset.v === '1' }); await recharger(); fichePoste(poste(p.id)); }
      catch (e) { toast(erreurTexte(e), 'erreur'); } }); });
    el.querySelectorAll('[data-retirer]').forEach(function (b) { b.addEventListener('click', async function () {
      if (!(await UI.confirmer(b, { texte: 'Retirer cette personne du poste ?', ok: 'Retirer' }))) return;
      try { await rpc('equipes_retirer', { p_affectation: b.dataset.retirer }); await recharger(); fichePoste(poste(p.id)); }
      catch (e) { toast(erreurTexte(e), 'erreur'); } }); });
  }

  // ---------- Panneau personne : ses missions sur les trois jours, placer sur une mission ----------
  function fichePersonne(q) {
    var M = O.aff.filter(function (a) { return a.personne_id === q.id; }).map(function (a) { return { a: a, p: poste(a.poste_id) }; }).filter(function (x) { return x.p; })
      .sort(function (x, y) { return JOURS.map(function (j) { return j[0]; }).indexOf(x.p.jour) - JOURS.map(function (j) { return j[0]; }).indexOf(y.p.jour) || minutes(x.p.debut) - minutes(y.p.debut); });
    var libres = (O.postes || []).filter(function (p) { return affPoste(p.id).length < p.besoin && !M.some(function (x) { return x.p.id === p.id; }); });
    var e = equipe(q.equipe_id), el = document.createElement('div'); el.className = 'pr-fiche';
    el.innerHTML = '<p class="op-info">' + lib(TYPES, q.type) + (e ? ' · ' + esc(e.nom) : '') + (O.tel[q.id] ? ' · <a href="tel:' + esc(O.tel[q.id].replace(/\s/g, '')) + '">' + esc(O.tel[q.id]) + '</a>' : '') + '</p>' +
      '<section class="pr-hist"><h3>Ses missions</h3>' + (M.length ? '<ul class="op-liste">' + M.map(function (x) {
        return '<li><span><b>' + esc(x.p.nom) + '</b><small>' + lib(JOURS, x.p.jour) + ' · ' + hm(x.p.debut) + ' à ' + hm(x.p.fin) + ' · ' + esc([lib(ESPACES, x.p.espace), x.p.lieu].filter(Boolean).join(', ') || 'lieu à préciser') + '</small></span>' +
          (ecriture() ? '<button type="button" class="ui-btn ui-btn-lien ui-btn-petit" data-retirer="' + x.a.id + '">Retirer</button>' : '') + '</li>'; }).join('') + '</ul>' : '<p class="pr-vide">Aucune mission pour l\'instant.</p>') +
      (ecriture() && libres.length ? '<div class="op-placer"><select class="op-mission" aria-label="Mission"><option value="">Choisir une mission</option>' +
        JOURS.map(function (j) { var L = libres.filter(function (p) { return p.jour === j[0]; }); return L.length ? '<optgroup label="' + j[1] + '">' + L.map(function (p) {
          return '<option value="' + p.id + '">' + hm(p.debut) + '-' + hm(p.fin) + ' · ' + esc(p.nom) + ' (' + affPoste(p.id).length + '/' + p.besoin + ')</option>'; }).join('') + '</optgroup>' : ''; }).join('') +
        '</select><button type="button" class="ui-btn ui-btn-marine ui-btn-petit" data-placer>Placer</button></div>' : '') + '</section>';
    UI.panneau.ouvrir({ titre: nomP(q), contenu: el });
    var pl = el.querySelector('[data-placer]');
    if (pl) pl.addEventListener('click', async function () {
      var m = el.querySelector('.op-mission').value; if (!m) return toast('Choisis une mission.', 'erreur');
      pl.disabled = true;
      try { var r = await rpc('equipes_affecter', { p_poste: m, p_personne: q.id });
        toast(r && r.hors_creneaux ? 'Placé, mais hors de ses disponibilités : préviens-le.' : 'Placé.'); await recharger(); fichePersonne(personne(q.id)); }
      catch (e) { pl.disabled = false; toast(erreurTexte(e), 'erreur'); }
    });
    el.querySelectorAll('[data-retirer]').forEach(function (b) { b.addEventListener('click', async function () {
      if (!(await UI.confirmer(b, { texte: 'Retirer cette mission ?', ok: 'Retirer' }))) return;
      try { await rpc('equipes_retirer', { p_affectation: b.dataset.retirer }); await recharger(); fichePersonne(personne(q.id)); }
      catch (e) { toast(erreurTexte(e), 'erreur'); } }); });
  }

  // ---------- Événements ----------
  async function clic(ev) {
    var b = ev.target.closest('[data-op]'); if (!b || !O.ouverte || !b.closest('#op-vue')) return;
    var a = b.dataset.op, v = b.dataset.v;
    if (a === 'vue') { O.vue = v; return rendre(); }
    if (a === 'jour') { O.jour = v; return rendre(); }
    if (a === 'nouveau') return fichePoste(null);
    if (a === 'poste') return fichePoste(poste(b.dataset.id));
    if (a === 'personne') return fichePersonne(personne(b.dataset.id));
    if (a === 'pointer') { b.disabled = true;
      try { await rpc('benevole_pointer', { p_affectation: b.dataset.id, p_arrive: v === '1' }); await recharger(); }
      catch (e) { b.disabled = false; toast(erreurTexte(e), 'erreur'); } }
  }
  var minuteur = null;
  function saisie(ev) {
    if (!O.ouverte || !ev.target.closest('#op-vue')) return;
    if (ev.target.matches('.op-h')) { O.heure = ev.target.value; rendre(); }
    else if (ev.target.matches('.op-eq')) { O.equipe = ev.target.value; rendre(); }
    else if (ev.target.matches('.op-q') && ev.type === 'input') {
      clearTimeout(minuteur); var t = ev.target;
      minuteur = setTimeout(function () { O.q = t.value; rendre(); var n = document.querySelector('#op-vue .op-q'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 200);
    }
  }
  var lie = false;
  async function recharger() { try { await lire(); if (O.ouverte) rendre(); } catch (e) { toast(erreurTexte(e), 'erreur'); } }

  async function ouvrir(reste, ctx) {
    O.ouverte = true; O.ctx = ctx || {}; window.scrollTo(0, 0);
    if (!lie) { lie = true; document.addEventListener('click', clic); document.addEventListener('input', saisie); document.addEventListener('change', saisie); }
    document.getElementById('vue').innerHTML = '<div id="op-vue" class="pr-vue op-vue"></div>';
    var z = document.getElementById('op-vue');
    if (O.postes) rendre(); else if (UI && UI.squelette) UI.squelette(z, 5);
    try { await lire(); } catch (e) {
      if (UI && UI.erreurBloc) UI.erreurBloc(z, { texte: 'Impossible de lire les opérations.', reessayer: function () { ouvrir(reste, ctx); } }); return;
    }
    if (O.ouverte) rendre();
  }
  // Le formulaire d'un poste, ouvert depuis l'Organigramme (26/12/2026) : créer, changer l'heure, le lieu ou le nombre, supprimer
  async function modifier(id, ctx) { O.ctx = ctx || O.ctx || {}; try { await lire(); } catch (e) { return toast(erreurTexte(e), 'erreur'); } fichePoste(id ? poste(id) : null); }
  window.QG_OPERATIONS = { ouvrir: ouvrir, modifier: modifier, quitter: function () { O.ouverte = false; },
    reinitialiser: function () { O.ouverte = false; O.postes = null; O.aff = []; O.pers = []; O.eq = []; O.tel = {}; O.q = ''; O.equipe = ''; O.heure = ''; O.vue = 'espaces'; } };
})();
