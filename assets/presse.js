// FLORE QG · Relations presse (rubrique « presse ») : les médias et leurs contacts, l'historique des échanges,
// les communiqués et les retombées. Les droits sont tenus par la base (migration qg_presse de flore-exposants) :
// l'écran ne protège rien. Aucune donnée dans ce fichier.
(function () {
  'use strict';
  var api = window.FLORE_API, UI = window.FLORE_UI;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function toast(m, t) { if (UI && UI.toast) UI.toast(m, { type: t }); }
  var NB = new Intl.NumberFormat('fr-FR');
  function dateFr(d) { if (!d) return ''; var p = String(d).slice(0, 10).split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }
  function aujourdhui() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }

  var STATUTS = [['a_contacter', 'À contacter'], ['contacte', 'Contacté'], ['relance', 'Relancé'], ['en_discussion', 'En discussion'],
                 ['interesse', 'Intéressé'], ['publie', 'Sujet paru'], ['sans_suite', 'Sans suite']];
  var TYPES = [['tele', 'Télévision'], ['radio', 'Radio'], ['presse_ecrite', 'Presse écrite'], ['magazine', 'Magazine'], ['web', 'Web'], ['agence', 'Agence'], ['createur', 'Créateur de contenu']];
  var PORTEES = [['local', 'Local'], ['regional', 'Régional'], ['national', 'National'], ['specialise', 'Spécialisé'], ['international', 'International']];
  var CANAUX = [['email', 'E-mail'], ['telephone', 'Téléphone'], ['courrier', 'Courrier'], ['communique', 'Communiqué'], ['rencontre', 'Rencontre'], ['reseaux', 'Réseaux sociaux'], ['autre', 'Autre']];
  var CP_STATUTS = [['brouillon', 'Brouillon'], ['pret', 'Prêt'], ['envoye', 'Envoyé']];
  var R_TYPES = [['article', 'Article'], ['reportage', 'Reportage'], ['interview', 'Interview'], ['podcast', 'Podcast'], ['post', 'Publication'], ['autre', 'Autre']];
  function lib(liste, v) { for (var i = 0; i < liste.length; i++) if (liste[i][0] === v) return liste[i][1]; return v || ''; }

  var P = { ouverte: false, ctx: null, vue: 'strategie', filtre: '', type: '', q: '', portee: '', zone: '', vague: '', medias: null, echanges: [], cps: [], ret: [], vagues: [] };
  var V_STATUTS = [['prevue', 'Prévue'], ['en_cours', 'En cours'], ['terminee', 'Terminée']];
  function ecriture() { return !!(P.ctx && P.ctx.ecriture); }

  async function lire() {
    var c = api.client;
    var r = await Promise.all([
      c.from('presse_medias').select('*').order('priorite').order('nom').limit(2000),
      c.from('presse_echanges').select('*').order('le', { ascending: false }).limit(5000),
      c.from('presse_communiques').select('*').order('cree_le', { ascending: false }).limit(500),
      c.from('presse_retombees').select('*').order('le', { ascending: false, nullsFirst: false }).limit(2000),
      c.from('presse_vagues').select('*').order('numero').limit(50)
    ]);
    r.forEach(function (x) { if (x.error) throw x.error; });
    P.medias = r[0].data || []; P.echanges = r[1].data || []; P.cps = r[2].data || []; P.ret = r[3].data || []; P.vagues = r[4].data || [];
  }
  function media(id) { return (P.medias || []).filter(function (m) { return m.id === id; })[0]; }
  function enRetard(m) { return m.prochaine_le && m.prochaine_le <= aujourdhui() && m.statut !== 'publie' && m.statut !== 'sans_suite'; }

  // ---------- Vue ----------
  function rendre() {
    var z = document.getElementById('pr-vue'); if (!z) return;
    var M = P.medias || [], contactes = M.filter(function (m) { return m.statut !== 'a_contacter'; }).length,
        chauds = M.filter(function (m) { return m.statut === 'en_discussion' || m.statut === 'interesse'; }).length,
        retard = M.filter(enRetard).length, audience = P.ret.reduce(function (s, r) { return s + (r.audience || 0); }, 0);
    var h = '<div class="titre-vue"><h1>Relations presse</h1></div>' +
      '<div class="pr-chiffres">' +
      '<button data-pr="filtre" data-v="">' + '<span>Médias suivis</span><b>' + M.length + '</b></button>' +
      '<button data-pr="filtre" data-v="contactes"><span>Contactés</span><b>' + contactes + '</b></button>' +
      '<button data-pr="filtre" data-v="chauds"><span>En discussion ou intéressés</span><b>' + chauds + '</b></button>' +
      '<button data-pr="filtre" data-v="retard"' + (retard ? ' class="pr-alerte"' : '') + '><span>Relances dues</span><b>' + retard + '</b></button>' +
      '<button data-pr="vue" data-v="retombees"><span>Retombées</span><b>' + P.ret.length + '</b>' + (audience ? '<small>' + NB.format(audience) + ' d\'audience</small>' : '') + '</button></div>' +
      '<div class="pr-onglets" role="tablist">' +
      [['strategie', 'Stratégie'], ['medias', 'Médias et contacts'], ['communiques', 'Communiqués'], ['retombees', 'Retombées']].map(function (o) {
        return '<button role="tab" aria-selected="' + (P.vue === o[0]) + '" data-pr="vue" data-v="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div>';
    if (P.vue === 'strategie') h += vueStrategie(); else if (P.vue === 'medias') h += vueMedias(); else if (P.vue === 'communiques') h += vueCps(); else h += vueRet();
    z.innerHTML = h;
  }

  // ---------- Stratégie : le plan par vagues, la carte des médias par portée puis zone, les repères pour parler de FLORE ----------
  function avance(L) {
    var c = L.filter(function (m) { return m.statut !== 'a_contacter'; }).length, chauds = L.filter(function (m) { return m.statut === 'en_discussion' || m.statut === 'interesse'; }).length,
        parus = L.filter(function (m) { return m.statut === 'publie'; }).length;
    return { n: L.length, c: c, chauds: chauds, parus: parus, pct: L.length ? Math.round(c / L.length * 100) : 0 };
  }
  function barre(a) { return '<span class="pr-avance"><i style="width:' + a.pct + '%"></i></span><small>' + a.c + ' contacté' + (a.c > 1 ? 's' : '') + ' sur ' + a.n +
    (a.chauds ? ' · ' + a.chauds + ' chaud' + (a.chauds > 1 ? 's' : '') : '') + (a.parus ? ' · ' + a.parus + ' paru' + (a.parus > 1 ? 's' : '') : '') + '</small>'; }
  function vueStrategie() {
    var M = P.medias || [];
    var h = '<section class="pr-bloc"><div class="pr-bloc-tete"><h2>Plan de contact</h2><p>Les vagues dans l\'ordre : qui on contacte, quand, avec quel message.</p>' +
      (ecriture() ? '<button class="ui-btn ui-btn-marine ui-btn-petit" data-pr="nouvelle-vague">Ajouter une vague</button>' : '') + '</div>';
    if (!P.vagues.length) h += '<p class="pr-vide">Aucune vague pour l\'instant. Une vague = un groupe de médias contactés à la même période avec le même message (par exemple : presse locale de l\'Ain en janvier, presse nationale santé en mars).</p>';
    else h += '<div class="pr-vagues">' + P.vagues.map(function (v) {
      var a = avance(M.filter(function (m) { return m.vague === v.numero; }));
      return '<button class="pr-vague-carte pr-v-' + v.statut + '" data-pr="vague" data-id="' + v.id + '"><span class="pr-vague-num">' + v.numero + '</span>' +
        '<span class="pr-vague-corps"><b>' + esc(v.titre) + '</b><small>' + esc([v.debut ? (v.fin ? 'Du ' + dateFr(v.debut) + ' au ' + dateFr(v.fin) : 'À partir du ' + dateFr(v.debut)) : 'Dates à fixer', lib(V_STATUTS, v.statut)].join(' · ')) + '</small>' +
        (v.cibles ? '<small>' + esc(v.cibles) + '</small>' : '') + barre(a) + '</span></button>'; }).join('') + '</div>';
    h += '</section><section class="pr-bloc"><div class="pr-bloc-tete"><h2>Carte des médias</h2><p>Par portée, puis par zone. Clique pour ouvrir la liste.</p></div><div class="pr-carte-medias">';
    PORTEES.forEach(function (pt) {
      var L = M.filter(function (m) { return m.portee === pt[0]; }), a = avance(L), zones = {};
      L.forEach(function (m) { var z = m.zone || 'Zone à préciser'; (zones[z] = zones[z] || []).push(m); });
      h += '<div class="pr-portee' + (L.length ? '' : ' pr-portee-vide') + '"><button class="pr-portee-tete" data-pr="carte" data-portee="' + pt[0] + '"><b>' + pt[1] + '</b><span>' + L.length + '</span></button>' +
        (L.length ? barre(a) + '<div class="pr-zones">' + Object.keys(zones).sort().map(function (z) {
          var az = avance(zones[z]);
          return '<button data-pr="carte" data-portee="' + pt[0] + '" data-zone="' + esc(z === 'Zone à préciser' ? '' : z) + '"><span>' + esc(z) + '</span><small>' + az.c + '/' + az.n + '</small></button>'; }).join('') + '</div>'
          : '<small class="pr-vide-petit">Aucun média pour l\'instant.</small>') + '</div>';
    });
    h += '</div></section>' +
      '<section class="pr-bloc pr-reperes"><div class="pr-bloc-tete"><h2>Repères pour parler de FLORE</h2><p>À garder sous les yeux avant chaque échange. Le kit presse (visuels, dossiers) est dans le bouton Applications en haut.</p></div><ul>' +
      '<li><b>Quoi, où, quand</b> : FLORE Festival, samedi 17 avril 2027, Ainterexpo, Bourg-en-Bresse (Ain).</li>' +
      '<li><b>La phrase</b> : « le premier festival sans gluten et sans lactose ». Un festival de musique, de goût et de bien-être qui se trouve être sans gluten et sans lactose, pas un salon médical.</li>' +
      '<li><b>À ne jamais dire</b> : « 100 % » (seuls le Jardin des Saveurs et les bars le sont entièrement), « sans lait » (on dit « sans lactose »), « tête d\'affiche » (on dit « à l\'affiche »).</li>' +
      '<li><b>Les angles qui marchent</b> : santé et intolérances (cœliaquie, SII), sortie en famille, gastronomie et artisans, musique et line-up, la région (Ain, Lyon, Genève).</li>' +
      '<li><b>Contact presse à donner</b> : contact@flore-festival.fr.</li></ul></section>';
    return h;
  }

  function vueMedias() {
    var q = P.q.toLowerCase(), L = (P.medias || []).filter(function (m) {
      if (P.filtre === 'contactes' && m.statut === 'a_contacter') return false;
      if (P.filtre === 'chauds' && m.statut !== 'en_discussion' && m.statut !== 'interesse') return false;
      if (P.filtre === 'retard' && !enRetard(m)) return false;
      if (P.filtre && ['contactes', 'chauds', 'retard'].indexOf(P.filtre) < 0 && m.statut !== P.filtre) return false;
      if (P.type && m.type !== P.type) return false;
      if (P.portee && m.portee !== P.portee) return false;
      if (P.zone && (m.zone || '') !== P.zone) return false;
      if (P.vague && String(m.vague || '') !== P.vague) return false;
      if (q && [m.nom, m.groupe, m.emission, m.contact_nom, m.zone, m.region].join(' ').toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    var h = '<div class="pr-barre"><input type="search" class="pr-recherche" placeholder="Rechercher un média, une émission, un contact" value="' + esc(P.q) + '" aria-label="Rechercher">' +
      '<select class="pr-type" aria-label="Type de média"><option value="">Tous les types</option>' + TYPES.map(function (t) { return '<option value="' + t[0] + '"' + (P.type === t[0] ? ' selected' : '') + '>' + t[1] + '</option>'; }).join('') + '</select>' +
      '<select class="pr-portee" aria-label="Portée"><option value="">Toutes les portées</option>' + PORTEES.map(function (t) { return '<option value="' + t[0] + '"' + (P.portee === t[0] ? ' selected' : '') + '>' + t[1] + '</option>'; }).join('') + '</select>' +
      (P.vagues.length ? '<select class="pr-vague" aria-label="Vague"><option value="">Toutes les vagues</option>' + P.vagues.map(function (v) { return '<option value="' + v.numero + '"' + (P.vague === String(v.numero) ? ' selected' : '') + '>Vague ' + v.numero + '</option>'; }).join('') + '</select>' : '') +
      (P.zone ? '<button class="pr-zone-actif" data-pr="zone" data-v="">' + esc(P.zone) + ' ×</button>' : '') +
      (ecriture() ? '<button class="ui-btn ui-btn-principal" data-pr="nouveau-media">Ajouter un média</button>' : '') + '</div>' +
      '<div class="pr-puces"><button data-pr="filtre" data-v=""' + (!P.filtre ? ' aria-pressed="true"' : '') + '>Tous</button>' +
      STATUTS.map(function (s) { var n = (P.medias || []).filter(function (m) { return m.statut === s[0]; }).length;
        return '<button data-pr="filtre" data-v="' + s[0] + '"' + (P.filtre === s[0] ? ' aria-pressed="true"' : '') + '>' + s[1] + ' <span>' + n + '</span></button>'; }).join('') + '</div>';
    if (!L.length) return h + '<p class="pr-vide">' + ((P.medias || []).length ? 'Aucun média pour ce filtre.' : 'Aucun média pour l\'instant.') + '</p>';
    h += '<div class="pr-table" role="table"><div class="pr-ligne pr-entete" role="row"><span>Média</span><span>Contact</span><span>Où on en est</span><span>Prochaine action</span></div>';
    L.forEach(function (m) {
      var der = P.echanges.filter(function (e) { return e.media_id === m.id; })[0];
      h += '<button class="pr-ligne" role="row" data-pr="media" data-id="' + m.id + '">' +
        '<span class="pr-media"><b>' + (m.priorite === 1 ? '<i class="pr-prio" title="Priorité haute"></i>' : '') + esc(m.nom) + '</b><small>' + esc([m.emission, lib(TYPES, m.type), lib(PORTEES, m.portee), m.zone].filter(Boolean).join(' · ')) + (m.vague ? ' · <i class="pr-vague-tag">Vague ' + m.vague + '</i>' : '') + '</small></span>' +
        '<span class="pr-contact">' + (m.contact_nom ? esc(m.contact_nom) + (m.contact_role ? '<small>' + esc(m.contact_role) + '</small>' : '') : '<small>Rédaction</small>') + '</span>' +
        '<span><em class="pr-statut pr-s-' + m.statut + '">' + lib(STATUTS, m.statut) + '</em>' + (der ? '<small>' + lib(CANAUX, der.canal) + ' le ' + dateFr(der.le) + '</small>' : '') + '</span>' +
        '<span class="pr-action' + (enRetard(m) ? ' pr-retard' : '') + '">' + esc(m.prochaine_action || '') + (m.prochaine_le ? '<small>' + (enRetard(m) ? 'Due depuis le ' : 'Le ') + dateFr(m.prochaine_le) + '</small>' : '') + '</span></button>';
    });
    return h + '</div><p class="pr-compte">' + L.length + ' média' + (L.length > 1 ? 's' : '') + '</p>';
  }

  function vueCps() {
    var h = '<div class="pr-barre">' + (ecriture() ? '<button class="ui-btn ui-btn-principal" data-pr="nouveau-cp">Nouveau communiqué</button>' : '') + '</div>';
    if (!P.cps.length) return h + '<p class="pr-vide">Aucun communiqué pour l\'instant.</p>';
    return h + '<div class="pr-cartes">' + P.cps.map(function (c) {
      return '<button class="pr-carte" data-pr="cp" data-id="' + c.id + '"><em class="pr-statut pr-cp-' + c.statut + '">' + lib(CP_STATUTS, c.statut) + '</em>' +
        '<b>' + esc(c.titre) + '</b><small>' + esc([c.envoye_le ? 'Envoyé le ' + dateFr(c.envoye_le) : '', c.cible].filter(Boolean).join(' · ')) + '</small></button>';
    }).join('') + '</div>';
  }

  function vueRet() {
    var h = '<div class="pr-barre">' + (ecriture() ? '<button class="ui-btn ui-btn-principal" data-pr="nouvelle-ret">Ajouter une retombée</button>' : '') + '</div>';
    if (!P.ret.length) return h + '<p class="pr-vide">Aucune retombée pour l\'instant.</p>';
    return h + '<div class="pr-table pr-table-ret" role="table"><div class="pr-ligne pr-entete" role="row"><span>Date</span><span>Média</span><span>Sujet</span><span>Audience</span></div>' +
      P.ret.map(function (r) {
        var m = r.media_id && media(r.media_id);
        return '<button class="pr-ligne" role="row" data-pr="ret" data-id="' + r.id + '"><span>' + (dateFr(r.le) || '<small>Date ?</small>') + '</span>' +
          '<span class="pr-media"><b>' + esc(m ? m.nom : (r.media_nom || '')) + '</b><small>' + lib(R_TYPES, r.type) + '</small></span>' +
          '<span>' + esc(r.titre) + (r.lien ? '<small>Lien enregistré</small>' : '') + '</span><span>' + (r.audience != null ? NB.format(r.audience) : '') + '</span></button>';
      }).join('') + '</div>';
  }

  // ---------- Formulaires (panneau) ----------
  function champ(c, v) {
    var dis = ecriture() ? '' : ' disabled', val = v == null ? '' : v, id = 'pr-c-' + c.n;
    var h = '<div class="ui-champ' + (c.large ? ' pr-large' : '') + '"><label for="' + id + '">' + c.l + (c.req ? ' *' : '') + '</label>';
    if (c.t === 'select') h += '<select id="' + id + '" name="' + c.n + '"' + dis + '>' + (c.vide ? '<option value="">' + c.vide + '</option>' : '') + c.o.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(val) === String(o[0]) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>';
    else if (c.t === 'area') h += '<textarea id="' + id + '" name="' + c.n + '" rows="' + (c.rows || 3) + '" maxlength="' + (c.max || 2000) + '"' + dis + '>' + esc(val) + '</textarea>';
    else h += '<input id="' + id + '" name="' + c.n + '" type="' + (c.t || 'text') + '"' + (c.max ? ' maxlength="' + c.max + '"' : '') + (c.req ? ' required' : '') + (c.ph ? ' placeholder="' + esc(c.ph) + '"' : '') + (c.liste ? ' list="pr-l-' + c.liste + '"' : '') + ' value="' + esc(val) + '"' + dis + '>' +
      (c.liste ? '<datalist id="pr-l-' + c.liste + '">' + valeursDistinctes(c.liste).map(function (x) { return '<option value="' + esc(x) + '">'; }).join('') + '</datalist>' : '');
    return h + '</div>';
  }
  function valeurs(form, champs) {
    var o = {};
    champs.forEach(function (c) {
      var v = form.elements[c.n].value.trim();
      if (c.t === 'number') o[c.n] = v === '' ? null : Number(v.replace(/\s/g, '').replace(',', '.'));
      else if (c.n === 'priorite') o[c.n] = Number(v);
      else if (c.n === 'vague') o[c.n] = v === '' ? null : Number(v);
      else o[c.n] = v === '' ? null : v;
    });
    return o;
  }
  function erreurTexte(e) {
    var m = String((e && (e.message || e.details)) || e || '');
    if (/presse_vagues_numero_key|duplicate key/.test(m)) return 'Ce numéro de vague existe déjà.';
    if (/presse_vagues_check|fin >= debut/.test(m)) return 'La fin de la vague est avant son début.';
    if (/email_check|presse_medias_email/.test(m)) return 'Adresse e-mail invalide.';
    if (/lien_check/.test(m)) return 'Le lien doit commencer par https://.';
    if (/row-level security|permission denied/.test(m)) return 'Tu n\'as pas le droit de modifier la presse.';
    return m || 'Enregistrement impossible.';
  }
  async function enregistrer(table, id, vals) {
    var c = api.client.from(table), r = id ? await c.update(vals).eq('id', id).select().single() : await c.insert(vals).select().single();
    if (r.error) throw r.error; return r.data;
  }
  async function supprimer(table, id, b, texte) {
    var ok = await UI.confirmer(b, { texte: texte, danger: true, ok: 'Supprimer' }); if (!ok) return false;
    var r = await api.client.from(table).delete().eq('id', id); if (r.error) throw r.error; return true;
  }

  function chMedia() { return [
    { n: 'nom', l: 'Média', req: true, max: 120 }, { n: 'emission', l: 'Émission, rubrique ou service', max: 160 },
    { n: 'type', l: 'Type', t: 'select', o: TYPES }, { n: 'portee', l: 'Portée', t: 'select', o: PORTEES },
    { n: 'zone', l: 'Zone (ville, département, pays)', max: 80, ph: 'Bourg-en-Bresse, Ain, Genève…', liste: 'zone' }, { n: 'region', l: 'Région', max: 80, ph: 'Auvergne-Rhône-Alpes, Suisse romande…', liste: 'region' },
    { n: 'vague', l: 'Vague de contact', t: 'select', vide: 'Aucune', o: P.vagues.map(function (v) { return [v.numero, 'Vague ' + v.numero + ' · ' + v.titre]; }) }, { n: 'suivi_par', l: 'Suivi par', max: 120 },
    { n: 'angle', l: 'Angle proposé à ce média', t: 'area', rows: 2, max: 500, large: true, ph: 'Le sujet qui l\'intéresse : santé, sortie en famille, gastronomie, musique…' },
    { n: 'statut', l: 'Où on en est', t: 'select', o: STATUTS }, { n: 'priorite', l: 'Priorité', t: 'select', o: [[1, 'Haute'], [2, 'Normale'], [3, 'Basse']] },
    { n: 'prochaine_action', l: 'Prochaine action', max: 300, large: true }, { n: 'prochaine_le', l: 'Pour le', t: 'date' },
    { n: 'contact_nom', l: 'Contact', max: 120, ph: 'Prénom Nom' }, { n: 'contact_role', l: 'Fonction', max: 120 },
    { n: 'email', l: 'E-mail', t: 'email', max: 200 }, { n: 'telephone', l: 'Téléphone', t: 'tel', max: 40 },
    { n: 'groupe', l: 'Groupe ou société', max: 120 }, { n: 'reference', l: 'Référence courrier', max: 60 },
    { n: 'adresse', l: 'Adresse postale', t: 'area', rows: 2, max: 300, large: true }, { n: 'note', l: 'Notes', t: 'area', rows: 4, max: 4000, large: true }
  ]; }
  var CH_VAGUE = [{ n: 'numero', l: 'Numéro', t: 'number', req: true }, { n: 'statut', l: 'État', t: 'select', o: V_STATUTS },
    { n: 'titre', l: 'Titre', req: true, max: 160, large: true, ph: 'Presse locale et régionale : annonce du line-up' },
    { n: 'debut', l: 'Du', t: 'date' }, { n: 'fin', l: 'Au', t: 'date' },
    { n: 'cibles', l: 'Cibles', max: 300, large: true, ph: 'Médias locaux de l\'Ain, radios lyonnaises, presse santé…' },
    { n: 'message', l: 'Message clé et angle', t: 'area', rows: 4, max: 2000, large: true }];
  var CH_ECH = [{ n: 'le', l: 'Date', t: 'date', req: true }, { n: 'canal', l: 'Par', t: 'select', o: CANAUX }, { n: 'resume', l: 'Ce qui s\'est dit', t: 'area', rows: 2, max: 2000, large: true }];
  var CH_CP = [{ n: 'titre', l: 'Titre', req: true, max: 200, large: true }, { n: 'statut', l: 'État', t: 'select', o: CP_STATUTS }, { n: 'envoye_le', l: 'Envoyé le', t: 'date' },
    { n: 'cible', l: 'Envoyé à', max: 300, large: true, ph: 'Presse régionale, nationale, santé…' }, { n: 'lien', l: 'Lien du communiqué', t: 'url', max: 600, large: true, ph: 'https://' },
    { n: 'note', l: 'Notes', t: 'area', rows: 4, max: 4000, large: true }];
  function chRet() {
    return [{ n: 'titre', l: 'Titre ou sujet', req: true, max: 300, large: true },
      { n: 'media_id', l: 'Média', t: 'select', vide: 'Hors liste (préciser ci-dessous)', o: (P.medias || []).map(function (m) { return [m.id, m.nom + (m.emission ? ' · ' + m.emission : '')]; }) },
      { n: 'media_nom', l: 'Média hors liste', max: 120 }, { n: 'le', l: 'Date de parution', t: 'date' }, { n: 'type', l: 'Format', t: 'select', o: R_TYPES },
      { n: 'audience', l: 'Audience estimée', t: 'number' }, { n: 'lien', l: 'Lien', t: 'url', max: 600, large: true, ph: 'https://' }, { n: 'note', l: 'Notes', t: 'area', rows: 3, max: 2000, large: true }];
  }

  function panneauForm(titre, champs, obj, table, extra) {
    var el = document.createElement('div'); el.className = 'pr-fiche';
    el.innerHTML = '<form class="pr-form">' + champs.map(function (c) { return champ(c, obj ? obj[c.n] : c.def); }).join('') +
      (ecriture() ? '<div class="pr-actions pr-large"><button class="ui-btn ui-btn-principal">Enregistrer</button>' +
        (obj ? '<button type="button" class="ui-btn ui-btn-danger ui-btn-petit" data-suppr>Supprimer</button>' : '') + '</div>' : '') + '</form>' + (extra || '');
    UI.panneau.ouvrir({ titre: titre, contenu: el });
    var form = el.querySelector('form');
    form.addEventListener('submit', async function (ev) {
      ev.preventDefault(); var b = form.querySelector('.ui-btn-principal'); b.disabled = true;
      try {
        var v = valeurs(form, champs);
        if (v.audience != null && (isNaN(v.audience) || v.audience < 0)) throw new Error('Audience : un nombre positif.');
        if (v.audience != null) v.audience = Math.round(v.audience);
        await enregistrer(table, obj && obj.id, v);
        toast(obj ? 'Enregistré.' : 'Ajouté.'); UI.panneau.fermer(); recharger();
      } catch (e) { b.disabled = false; toast(erreurTexte(e), 'erreur'); }
    });
    var s = el.querySelector('[data-suppr]');
    if (s) s.addEventListener('click', async function () {
      try { if (await supprimer(table, obj.id, s, 'Supprimer « ' + (obj.nom || obj.titre) + ' » ?' + (table === 'presse_medias' ? ' Son historique sera effacé aussi.' : ''))) { toast('Supprimé.'); UI.panneau.fermer(); recharger(); } }
      catch (e) { toast(erreurTexte(e), 'erreur'); }
    });
    return el;
  }

  function ficheMedia(m) {
    var hist = m ? P.echanges.filter(function (e) { return e.media_id === m.id; }) : [];
    var ret = m ? P.ret.filter(function (r) { return r.media_id === m.id; }) : [];
    var extra = '';
    if (m) {
      extra = '<section class="pr-hist"><h3>Historique des échanges</h3>' +
        (ecriture() ? '<form class="pr-form pr-form-ech">' + CH_ECH.map(function (c) { return champ(c, c.n === 'le' ? aujourdhui() : c.n === 'canal' ? 'email' : ''); }).join('') +
          '<div class="pr-actions pr-large"><button class="ui-btn ui-btn-marine ui-btn-petit">Ajouter à l\'historique</button></div></form>' : '') +
        (hist.length ? '<ol>' + hist.map(function (e) {
          return '<li><div><b>' + dateFr(e.le) + '</b> · ' + lib(CANAUX, e.canal) + (ecriture() ? '<button type="button" class="ui-btn ui-btn-lien ui-btn-petit" data-ech-suppr="' + e.id + '" aria-label="Supprimer cet échange">Supprimer</button>' : '') + '</div><p>' + esc(e.resume) + '</p></li>'; }).join('') + '</ol>' : '<p class="pr-vide">Aucun échange noté.</p>') +
        (ret.length ? '<h3>Retombées</h3><ul>' + ret.map(function (r) { return '<li>' + (r.le ? dateFr(r.le) + ' · ' : '') + esc(r.titre) + (r.lien ? ' · <a href="' + esc(r.lien) + '" target="_blank" rel="noopener">ouvrir</a>' : '') + '</li>'; }).join('') + '</ul>' : '') + '</section>';
    }
    var el = panneauForm(m ? m.nom : 'Nouveau média', chMedia(), m || { type: 'presse_ecrite', portee: 'national', statut: 'a_contacter', priorite: 2 }, 'presse_medias', extra);
    if (!m) return;
    var fe = el.querySelector('.pr-form-ech');
    if (fe) fe.addEventListener('submit', async function (ev) {
      ev.preventDefault(); var b = fe.querySelector('button'); b.disabled = true;
      try {
        var v = valeurs(fe, CH_ECH); if (!v.resume) throw new Error('Note ce qui s\'est dit.');
        v.media_id = m.id; await enregistrer('presse_echanges', null, v);
        if (m.statut === 'a_contacter') await enregistrer('presse_medias', m.id, { statut: 'contacte' });
        toast('Échange ajouté.'); await recharger(); ficheMedia(media(m.id));
      } catch (e) { b.disabled = false; toast(erreurTexte(e), 'erreur'); }
    });
    el.querySelectorAll('[data-ech-suppr]').forEach(function (b) {
      b.addEventListener('click', async function () {
        try { if (await supprimer('presse_echanges', b.dataset.echSuppr, b, 'Supprimer cet échange ?')) { await recharger(); ficheMedia(media(m.id)); } }
        catch (e) { toast(erreurTexte(e), 'erreur'); }
      });
    });
  }
  function valeursDistinctes(k) { var o = {}; (P.medias || []).forEach(function (m) { if (m[k]) o[m[k]] = 1; }); return Object.keys(o).sort(); }
  function ficheVague(v) {
    var prochain = P.vagues.reduce(function (n, x) { return Math.max(n, x.numero); }, 0) + 1;
    var L = v ? (P.medias || []).filter(function (m) { return m.vague === v.numero; }) : [];
    panneauForm(v ? 'Vague ' + v.numero + ' · ' + v.titre : 'Nouvelle vague', CH_VAGUE, v || { numero: prochain, statut: 'prevue' }, 'presse_vagues',
      v ? '<section class="pr-hist"><h3>Médias de cette vague (' + L.length + ')</h3>' + (L.length ? '<ul>' + L.map(function (m) { return '<li>' + esc(m.nom) + ' · ' + lib(STATUTS, m.statut) + '</li>'; }).join('') + '</ul>'
        : '<p class="pr-vide">Aucun média. Choisis la vague dans la fiche de chaque média.</p>') + '</section>' : '');
  }
  function ficheCp(c) { panneauForm(c ? c.titre : 'Nouveau communiqué', CH_CP, c || { statut: 'brouillon' }, 'presse_communiques',
    c && c.lien ? '<p><a class="ui-btn" href="' + esc(c.lien) + '" target="_blank" rel="noopener">Ouvrir le communiqué</a></p>' : ''); }
  function ficheRet(r) { panneauForm(r ? r.titre : 'Nouvelle retombée', chRet(), r || { type: 'article' }, 'presse_retombees',
    r && r.lien ? '<p><a class="ui-btn" href="' + esc(r.lien) + '" target="_blank" rel="noopener">Ouvrir la retombée</a></p>' : ''); }

  // ---------- Événements ----------
  function clic(ev) {
    var b = ev.target.closest('[data-pr]'); if (!b || !P.ouverte || !b.closest('#pr-vue')) return;
    var a = b.dataset.pr, v = b.dataset.v;
    if (a === 'vue') { P.vue = v; return rendre(); }
    if (a === 'filtre') { P.vue = 'medias'; P.filtre = v; return rendre(); }
    if (a === 'nouveau-media') return ficheMedia(null);
    if (a === 'nouvelle-vague') return ficheVague(null);
    if (a === 'vague') return ficheVague(P.vagues.filter(function (x) { return x.id === b.dataset.id; })[0]);
    if (a === 'carte') { P.vue = 'medias'; P.filtre = ''; P.portee = b.dataset.portee || ''; P.zone = b.dataset.zone || ''; P.vague = ''; return rendre(); }
    if (a === 'zone') { P.zone = ''; return rendre(); }
    if (a === 'nouveau-cp') return ficheCp(null);
    if (a === 'nouvelle-ret') return ficheRet(null);
    if (a === 'media') return ficheMedia(media(b.dataset.id));
    if (a === 'cp') return ficheCp(P.cps.filter(function (c) { return c.id === b.dataset.id; })[0]);
    if (a === 'ret') return ficheRet(P.ret.filter(function (r) { return r.id === b.dataset.id; })[0]);
  }
  var minuteur = null;
  function saisie(ev) {
    if (!P.ouverte) return;
    if (ev.target.matches('#pr-vue .pr-recherche')) {
      clearTimeout(minuteur); var t = ev.target;
      minuteur = setTimeout(function () { P.q = t.value; rendre(); var n = document.querySelector('#pr-vue .pr-recherche'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 200);
    } else if (ev.target.matches('#pr-vue .pr-type')) { P.type = ev.target.value; rendre(); }
    else if (ev.target.matches('#pr-vue .pr-portee')) { P.portee = ev.target.value; rendre(); }
    else if (ev.target.matches('#pr-vue .pr-vague')) { P.vague = ev.target.value; rendre(); }
  }
  var lie = false;
  async function recharger() { try { await lire(); if (P.ouverte) rendre(); } catch (e) { toast(erreurTexte(e), 'erreur'); } }

  async function ouvrir(reste, ctx) {
    P.ouverte = true; P.ctx = ctx || {}; window.scrollTo(0, 0);
    if (!lie) { lie = true; document.addEventListener('click', clic); document.addEventListener('input', saisie); document.addEventListener('change', saisie); }
    document.getElementById('vue').innerHTML = '<div id="pr-vue" class="pr-vue"></div>';
    var z = document.getElementById('pr-vue');
    if (P.medias) rendre(); else if (UI && UI.squelette) UI.squelette(z, 5);
    try { await lire(); } catch (e) {
      if (UI && UI.erreurBloc) UI.erreurBloc(z, { texte: 'Impossible de lire la presse.', reessayer: function () { ouvrir(reste, ctx); } }); return;
    }
    if (P.ouverte) rendre();
  }
  window.QG_PRESSE = { ouvrir: ouvrir, quitter: function () { P.ouverte = false; },
    reinitialiser: function () { P.ouverte = false; P.medias = null; P.echanges = []; P.cps = []; P.ret = []; P.vagues = []; P.q = ''; P.filtre = ''; P.type = ''; P.portee = ''; P.zone = ''; P.vague = ''; P.vue = 'strategie'; } };
})();
