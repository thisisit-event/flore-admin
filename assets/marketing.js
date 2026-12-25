// FLORE QG · Marketing (admin complet) : bande « Pub Meta du mois » et calendrier Facebook, posés au-dessus du plan Meta du BP
// (assets/outils.js, règle bp2027@marketing, bande: 'marketing').
// Aucun chiffre dans ce dépôt (public) : tout est lu dans la base, outils_docs (outil bp2027, chemin meta-suivi,
// un document par mois AAAA-MM, droits de l'outil BP donc rubrique compta). Le document est écrit chaque matin par la
// tâche planifiée flore-pub-meta-matin (meta_budget.py, hors dépôt) : dépensé chez Meta, prélevé en banque, pas encore
// prélevé, encore prévu, projeté frais compris face au budget du mois, campagnes, décisions et sources.
(function () {
  'use strict';
  var api = window.FLORE_API;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var E2 = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2 });
  var E0 = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
  function eur(v) { return E2.format(Number(v || 0)); }
  function n(v) { return Number(v || 0); }
  var PARIS = { timeZone: 'Europe/Paris' };
  function moisParis() {
    var p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit' }).formatToParts(new Date());
    var a = '', m = '';
    p.forEach(function (x) { if (x.type === 'year') a = x.value; if (x.type === 'month') m = x.value; });
    return a + '-' + m;
  }
  // « 20/12 à 21 h 38 », à l'heure de Paris
  function quand(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d)) return '';
    var p = {};
    new Intl.DateTimeFormat('fr-FR', Object.assign({ day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }, PARIS))
      .formatToParts(d).forEach(function (x) { p[x.type] = x.value; });
    return p.day + '/' + p.month + ' à ' + Number(p.hour) + ' h ' + p.minute;
  }
  function jour(iso) { var q = quand(iso); return q ? q.split(' à ')[0] : ''; }

  var CSS = [
    '.mk-bande.mkm-hote{display:block;padding:0;gap:0;background:var(--ui-carte,#fff);border-bottom:1px solid var(--ui-trait,#E3E3DE);font:400 13px/1.35 var(--ui-police,Inter,system-ui,sans-serif);color:var(--ui-texte,#1B1F24)}',
    '.mkm{display:grid;grid-template-columns:auto 1fr;gap:10px 14px;padding:10px 14px 9px;align-items:stretch}',
    '.mkm-proj{grid-row:span 2;display:flex;flex-direction:column;justify-content:center;gap:2px;min-width:180px;padding:9px 14px;border-radius:6px;background:var(--ui-marine,#163657);color:#fff;box-shadow:0 1px 2px rgba(15,39,66,.25)}',
    '.mkm-proj.limite{background:var(--ui-orange,#A34A17)}.mkm-proj.depasse{background:var(--ui-rouge,#B53328)}',
    '.mkm-proj span{font-size:12px;font-weight:500;opacity:.9}',
    '.mkm-proj b{font-size:26px;line-height:1.1;font-weight:700;font-variant-numeric:tabular-nums;letter-spacing:-.01em}',
    '.mkm-proj small{font-size:12px;font-variant-numeric:tabular-nums;opacity:.95}',
    '.mkm-haut{display:flex;align-items:center;gap:8px 10px;flex-wrap:wrap;min-width:0}',
    '.mkm-titre{font-weight:600;color:var(--ui-marine,#163657);font-size:14px}',
    '.mkm-maj{color:var(--ui-doux,#4A525C);font-size:12px}',
    '.mkm-b{margin-left:auto;min-height:28px;padding:0 10px;border:1px solid var(--ui-trait-fort,#C9CCD1);border-radius:4px;background:var(--ui-carte,#fff);color:var(--ui-marine,#163657);font:500 12px/26px var(--ui-police,Inter,sans-serif);cursor:pointer}',
    '.mkm-b:hover{border-color:var(--ui-marine,#163657)}',
    '.mkm-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;min-width:0}',
    '.mkm-k{display:flex;flex-direction:column;gap:1px;padding:6px 10px;border:1px solid var(--ui-trait,#E3E3DE);border-left:3px solid var(--c,#163657);border-radius:4px;background:var(--ui-fond,#F4F4F1);min-width:0}',
    '.mkm-k span{font-size:12px;color:var(--ui-doux,#4A525C)}',
    '.mkm-k b{font-size:17px;font-weight:700;color:var(--ui-marine,#163657);font-variant-numeric:tabular-nums}',
    '.mkm-k small{font-size:12.5px;line-height:1.35;color:var(--ui-doux,#4A525C)}',
    '.mkm-jauge{grid-column:2;position:relative;height:10px;border-radius:3px;background:var(--ui-fond,#F4F4F1);box-shadow:inset 0 0 0 1px var(--ui-trait,#E3E3DE);overflow:visible;margin-top:2px}',
    '.mkm-jauge i{position:absolute;top:0;bottom:0}',
    '.mkm-jauge i:first-child{border-radius:3px 0 0 3px}',
    '.mkm-jauge .s-paye{background:#163657}.mkm-jauge .s-du{background:#5E7A95}',
    '.mkm-jauge .s-prevu{background:repeating-linear-gradient(135deg,#B9C8D8 0 4px,#E6EDF4 4px 8px);box-shadow:inset 0 0 0 1px #8FA6BE}',
    '.mkm-jauge .s-frais{background:#A7AEB6}.mkm-jauge .s-trop{background:var(--ui-rouge,#B53328)}',
    '.mkm-jauge em{position:absolute;top:-4px;bottom:-4px;width:2px;background:var(--ui-texte,#1B1F24)}',
    '.mkm-leg{grid-column:2;display:flex;flex-wrap:wrap;gap:2px 12px;font-size:12.5px;color:var(--ui-doux,#4A525C);margin-top:-4px}',
    '.mkm-leg span::before{content:"";display:inline-block;width:9px;height:9px;margin-right:5px;border-radius:2px;vertical-align:-1px;background:var(--c)}',
    '.mkm-det{grid-column:1/-1;display:grid;grid-template-columns:1.3fr 1fr 1fr;gap:10px 18px;padding-top:8px;border-top:1px solid var(--ui-trait,#E3E3DE);max-height:46vh;overflow:auto}',
    '.mkm-det[hidden]{display:none}',
    '.mkm-det h3{margin:0 0 5px;font-size:12px;font-weight:600;color:var(--ui-marine,#163657)}',
    '.mkm-det ul{margin:0;padding:0;list-style:none;display:grid;gap:5px}',
    '.mkm-det li{font-size:12.5px;line-height:1.4}',
    '.mkm-det li b{font-variant-numeric:tabular-nums}',
    '.mkm-det .doux{color:var(--ui-doux,#4A525C)}',
    '.mkm-camp{display:flex;justify-content:space-between;gap:10px}',
    '.mkm-alerte{padding:2px 8px;border-radius:3px;background:var(--ui-orange-bg,#FFEFE4);color:var(--ui-orange-fonce,#8F3E10);font-size:12px;font-weight:500}',
    '.mkm-vide{padding:10px 14px;color:var(--ui-doux,#4A525C);font-size:13px}',
    '.mkf{border-top:1px solid var(--ui-trait,#E3E3DE);padding:9px 14px 10px}',
    '.mkf-haut{display:flex;align-items:center;gap:8px 10px;flex-wrap:wrap}',
    '.mkf-sem{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px;margin-top:8px}',
    '.mkf-j{padding:5px 7px;border:1px solid var(--ui-trait,#E3E3DE);border-top:3px solid var(--c,#C9CCD1);border-radius:4px;background:var(--ui-fond,#F4F4F1);min-width:0;font-size:12px;line-height:1.3}',
    'button.mkf-j{display:block;width:100%;height:100%;font-family:inherit;color:inherit;text-align:left;cursor:pointer}',
    '.mkf-j span{overflow-wrap:normal;hyphens:auto}',
    'button.mkf-j:hover{background:var(--ui-carte,#fff)}',
    'button.mkf-j:focus-visible{outline:2px solid var(--ui-marine,#163657);outline-offset:2px}',
    '.mkf-tout li.mkf-vu{background:var(--ui-marine-voile,#E6EDF4)}',
    '.mkf-j b{display:block;font-size:12.5px;color:var(--ui-doux,#4A525C);font-weight:600}',
    '.mkf-j span{display:block;overflow-wrap:anywhere}',
    '.mkf-j.auj{box-shadow:0 0 0 2px var(--ui-marine,#163657)}',
    '.mkf-leg{display:flex;flex-wrap:wrap;gap:2px 12px;font-size:12.5px;color:var(--ui-doux,#4A525C)}',
    '.mkf-leg span::before{content:"";display:inline-block;width:9px;height:9px;margin-right:5px;border-radius:2px;vertical-align:-1px;background:var(--c)}',
    '.mkf-tout{margin-top:10px;max-height:52vh;overflow:auto;border-top:1px solid var(--ui-trait,#E3E3DE);padding-top:8px}',
    '.mkf-tout[hidden]{display:none}',
    '.mkf-tout h3{margin:12px 0 4px;font-size:12.5px;font-weight:600;color:var(--ui-marine,#163657)}',
    '.mkf-tout h3:first-child{margin-top:0}',
    '.mkf-tout ul{margin:0;padding:0;list-style:none;display:grid;gap:4px}',
    '.mkf-tout li{font-size:12.5px;line-height:1.4;padding-left:10px;border-left:3px solid var(--c,#C9CCD1)}',
    '.mkf-tout details{margin-top:2px}.mkf-tout summary{cursor:pointer;color:var(--ui-marine,#163657);font-size:12px}',
    '.mkf-tout pre{white-space:pre-wrap;font:400 12.5px/1.45 var(--ui-police,Inter,sans-serif);margin:4px 0 0;padding:6px 8px;background:var(--ui-fond,#F4F4F1);border-radius:4px}',
    '.mkf-tf{font-size:12px;color:var(--ui-doux,#4A525C);margin:0 0 4px}',
    '@media (max-width:899px){.mkf{padding:8px 10px}.mkf-sem{grid-template-columns:repeat(2,minmax(0,1fr))}}',
    '@media (max-width:899px){',
    ' .mkm{grid-template-columns:1fr;gap:8px;padding:8px 10px}',
    ' .mkm-proj{grid-row:auto;flex-direction:row;flex-wrap:wrap;justify-content:flex-start;align-items:baseline;gap:0 10px;padding:7px 12px;min-width:0}',
    ' .mkm-proj b{font-size:22px}.mkm-proj small{flex-basis:100%}',
    ' .mkm-kpis{grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}',
    ' .mkm-k{padding:4px 8px}.mkm-k b{font-size:15px}',
    ' .mkm-jauge,.mkm-leg{grid-column:1}',
    ' .mkm-maj{flex:1 1 auto;order:3}.mkm-b{order:4}',
    ' .mkm-b{min-height:44px;padding:0 14px;font-size:14px}',
    ' .mkm-det{grid-template-columns:1fr;max-height:40vh}',
    '}'
  ].join('\n');
  function style() {
    if (document.getElementById('mkm-style')) return;
    var s = document.createElement('style');
    s.id = 'mkm-style';
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  function jauge(d) {
    var paye = n(d.facture_mois) + n(d.paye_par_fonds), du = n(d.non_preleve), prevu = n(d.prevu), frais = n(d.frais);
    var proj = n(d.projete), budget = n(d.budget), max = Math.max(budget, proj) || 1;
    var x = 0, h = '';
    [['s-paye', paye], ['s-du', du], ['s-prevu', prevu], ['s-frais', frais]].forEach(function (s) {
      if (s[1] <= 0) return;
      var w = Math.min(s[1], max - x) / max * 100;
      h += '<i class="' + s[0] + '" style="left:' + (x / max * 100).toFixed(2) + '%;width:' + w.toFixed(2) + '%"></i>';
      x += s[1];
    });
    if (proj > budget) h += '<i class="s-trop" style="left:' + (budget / max * 100).toFixed(2) + '%;width:' + ((proj - budget) / max * 100).toFixed(2) + '%"></i>';
    h += '<em style="left:calc(' + (budget / max * 100).toFixed(2) + '% - 1px)" title="Budget du mois : ' + esc(eur(budget)) + '"></em>';
    var lib = 'Payé ' + eur(paye) + ', pas encore prélevé ' + eur(du) + ', encore prévu ' + eur(prevu) + ', frais ' + eur(frais) + ', budget ' + eur(budget);
    return '<div class="mkm-jauge" role="img" aria-label="' + esc(lib) + '">' + h + '</div>' +
      '<div class="mkm-leg" aria-hidden="true"><span style="--c:#163657">Payé ' + esc(eur(paye)) + '</span><span style="--c:#5E7A95">Pas encore prélevé</span>' +
      '<span style="--c:#B9C8D8">Encore prévu</span><span style="--c:#A7AEB6">Frais ' + esc(eur(frais)) + '</span><span style="--c:#1B1F24">Budget ' + esc(E0.format(budget)) + '</span></div>';
  }

  function detail(d) {
    var camps = (d.campagnes || []).filter(function (c) { return n(c.prevu) > 0; });
    var c1 = camps.length ? camps.map(function (c) {
      var t = c.trois_jours || {};
      return '<li><div class="mkm-camp"><span>' + esc(c.nom) + '</span><b>' + esc(eur(c.prevu)) + '</b></div><span class="doux">' +
        (c.fin ? 'jusqu\'au ' + esc(jour(c.fin)) + ' · ' : '') + (c.total ? 'budget total ' + esc(E0.format(c.total)) : 'budget ' + esc(eur(c.jour)) + ' par jour') +
        ' · 3 jours : ' + n(t.pan) + ' panier' + (n(t.pan) > 1 ? 's' : '') + (c.cout_panier ? ' à ' + esc(eur(c.cout_panier)) : '') +
        (n(t.ach) ? ', ' + n(t.ach) + ' achat' + (n(t.ach) > 1 ? 's' : '') + ' vu' + (n(t.ach) > 1 ? 's' : '') + ' par Meta' : '') + '</span></li>';
    }).join('') : '<li class="doux">Plus rien de prévu ce mois-ci.</li>';
    var dec = (d.decisions || []).slice(0, 4);
    var c2 = dec.length ? dec.map(function (x) { return '<li><b>' + esc(jour(x.le)) + '</b> ' + esc(x.texte) + '</li>'; }).join('') : '<li class="doux">Aucune décision ce mois-ci.</li>';
    var S = d.sources || {}, autre = n(d.preleve_autre), ops = d.preleve_ops || [];
    var rappro = '';
    if (autre > 0.5) rappro = 'Sur les ' + eur(d.preleve) + ' prélevés, ' + eur(d.facture_mois) + ' paient la pub du mois et ' + eur(autre) + ' la fin du mois d\'avant et les frais.';
    else if (autre < -0.5) rappro = eur(-autre) + ' déjà facturés par Meta ne sont pas encore lus en banque (relevé du lundi).';
    if (n(d.paye_par_fonds) > 0.5) rappro += (rappro ? ' ' : '') + 'Boosts Instagram du mois payés par les fonds versés avant : ' + eur(d.paye_par_fonds) + '.';
    var c3 = '<li><b>Dépensé</b> <span class="doux">' + esc(S.depense) + '</span></li>' +
      '<li><b>Prélevé</b> <span class="doux">' + esc(S.preleve) + (ops.length ? ' : ' + ops.map(function (o) { return esc(eur(o.montant)) + ' le ' + esc(o.le.slice(8, 10) + '/' + o.le.slice(5, 7)); }).join(', ') : '') + '</span></li>' +
      '<li><b>Pas encore prélevé</b> <span class="doux">' + esc(S.non_preleve) + '</span></li>' +
      '<li><b>Prévu</b> <span class="doux">' + esc(S.prevu) + '</span></li>' +
      '<li><b>Frais</b> <span class="doux">' + esc(S.frais) + '</span></li>' +
      (rappro ? '<li class="doux">' + esc(rappro) + '</li>' : '');
    return '<div><h3>Ce qui reste prévu</h3><ul>' + c1 + '</ul></div><div><h3>Décisions</h3><ul>' + c2 + '</ul></div><div><h3>D\'où viennent les chiffres</h3><ul>' + c3 + '</ul></div>';
  }

  var ouvert = false;
  async function bandeMeta(el) {
    if (!el) return;
    el.innerHTML = '<div class="mkm-vide">Pub Meta du mois…</div>';
    var mois = moisParis();
    var r = await api.client.from('outils_docs').select('doc_id,donnees').eq('outil', 'bp2027').eq('chemin', 'meta-suivi')
      .lte('doc_id', mois).order('doc_id', { ascending: false }).limit(1);
    if (!el.isConnected) return;
    if (r.error) { el.innerHTML = '<div class="mkm-vide">Pub Meta du mois illisible pour le moment.</div>'; return; }
    var d = r.data && r.data[0] && r.data[0].donnees;
    if (!d) { el.innerHTML = '<div class="mkm-vide">Le point Meta du mois n\'est pas encore en base. Il s\'écrit chaque matin à 7 h 40.</div>'; return; }
    var autreMois = d.mois !== mois;
    var vieux = !d.maj_le || (Date.now() - new Date(d.maj_le).getTime()) > 30 * 3600 * 1000;
    var statut = d.statut === 'depasse' ? ['depasse', 'ui-badge-refuse', 'Au-dessus du budget'] : d.statut === 'limite' ? ['limite', 'ui-badge-en-attente', 'À la limite'] : ['ok', 'ui-badge-valide', 'Dans le budget'];
    var reste = n(d.reste);
    var finPrevu = d.prevu_jusqua ? 'jusqu\'au ' + jour(d.prevu_jusqua) : 'rien de programmé';
    el.innerHTML = '<section class="mkm" aria-label="Budget pub Meta du mois">' +
      '<div class="mkm-proj ' + statut[0] + '"><span>Projeté fin ' + esc((d.libelle || '').split(' ')[0]) + '</span><b>' + esc(eur(d.projete)) + '</b>' +
        '<small>sur ' + esc(E0.format(n(d.budget))) + ' · ' + (reste >= 0 ? 'marge ' + esc(eur(reste)) : esc(eur(-reste)) + ' de trop') + '</small></div>' +
      '<div class="mkm-haut"><span class="mkm-titre">Pub Meta · ' + esc(d.libelle) + '</span><span class="ui-badge ' + statut[1] + '">' + statut[2] + '</span>' +
        (autreMois ? '<span class="mkm-alerte">Point du mois précédent : celui de ce mois arrive au prochain passage</span>' : '') +
        (vieux && !autreMois ? '<span class="mkm-alerte">Pas mis à jour depuis le ' + esc(quand(d.maj_le)) + '</span>' : '') +
        '<span class="mkm-maj">Mis à jour le ' + esc(quand(d.maj_le)) + '</span>' +
        '<button type="button" class="mkm-b" aria-expanded="' + ouvert + '" aria-controls="mkm-det">' + (ouvert ? 'Masquer le détail' : 'Détail') + '</button></div>' +
      '<div class="mkm-kpis">' +
        '<div class="mkm-k" style="--c:#163657"><span>Dépensé chez Meta</span><b>' + esc(eur(d.depense)) + '</b><small>au ' + esc(quand(d.depense_jusqua)) + '</small></div>' +
        '<div class="mkm-k" style="--c:#23793F"><span>Déjà prélevé</span><b>' + esc(eur(d.preleve)) + '</b><small>banque, ' + (d.preleve_ops || []).length + ' prélèvement' + ((d.preleve_ops || []).length > 1 ? 's' : '') + '</small></div>' +
        '<div class="mkm-k" style="--c:#5E7A95"><span>Pas encore prélevé</span><b>' + esc(eur(d.non_preleve)) + '</b><small>solde dû chez Meta</small></div>' +
        '<div class="mkm-k" style="--c:#8FA6BE"><span>Encore prévu</span><b>' + esc(eur(d.prevu)) + '</b><small>' + esc(finPrevu) + '</small></div>' +
      '</div>' +
      jauge(d) +
      '<div class="mkm-det" id="mkm-det"' + (ouvert ? '' : ' hidden') + '>' + detail(d) + '</div>' +
    '</section>';
    var b = el.querySelector('.mkm-b'), det = el.querySelector('#mkm-det');
    b.addEventListener('click', function () {
      ouvert = det.hidden;
      det.hidden = !ouvert;
      b.setAttribute('aria-expanded', String(ouvert));
      b.textContent = ouvert ? 'Masquer le détail' : 'Détail';
    });
  }

  // Calendrier Facebook (outils_docs : outil bp2027, chemin facebook-calendrier, doc courant), écrit par
  // fb_calendrier.py (hors dépôt). Aucun texte ni chiffre dans ce dépôt : tout vient de la base.
  var PIL = { A: ['Actu sourcée', '#2F7D5B'], B: ['Info FLORE', '#163657'], C: ['Parler au public', '#C2547E'], '-': ['Repos', '#C9CCD1'] };
  function isoParis(d) { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(d || new Date()); }
  function jm(iso) { return iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) : ''; }
  var JOURS = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
  function nomJour(iso) { return JOURS[new Date(iso + 'T12:00:00').getDay()]; }
  var fbOuvert = false;
  async function bandeFacebook(el) {
    if (!el) return;
    el.innerHTML = '<div class="mkm-vide">Calendrier Facebook…</div>';
    var r = await api.client.from('outils_docs').select('donnees').eq('outil', 'bp2027').eq('chemin', 'facebook-calendrier').eq('doc_id', 'courant').limit(1);
    if (!el.isConnected) return;
    var d = !r.error && r.data && r.data[0] && r.data[0].donnees;
    if (!d) { el.innerHTML = '<div class="mkm-vide">Le calendrier Facebook n\'est pas encore en base.</div>'; return; }
    var auj = isoParis(), tous = [];
    (d.semaines || []).forEach(function (s) { (s.jours || []).forEach(function (j) { tous.push(j); }); });
    var proch = tous.filter(function (j) { return j.date >= auj; });
    var vus = {}, sept = [];
    proch.forEach(function (j) { if (sept.length < 7 && !vus[j.date]) { vus[j.date] = []; sept.push(j.date); } if (vus[j.date]) vus[j.date].push(j); });
    var cases = sept.map(function (dt) {
      var js = vus[dt], c = PIL[js[0].pilier] || PIL['-'];
      // Un jour avec un post s'ouvre : le calendrier se déplie dessus, texte compris (25/12/2026)
      var clic = js.some(function (j) { return j.pilier !== '-'; }), bal = clic ? 'button' : 'div';
      return '<' + bal + (clic ? ' type="button" data-mkf-jour="' + esc(dt) + '"' : '') + ' class="mkf-j' + (dt === auj ? ' auj' : '') + '" style="--c:' + c[1] + '"><b>' + esc(nomJour(dt) + ' ' + jm(dt)) + '</b>' +
        js.map(function (j) { return '<span title="' + esc((PIL[j.pilier] || PIL['-'])[0] + ' · ' + (j.sujet || '')) + '">' + esc((j.heure ? j.heure.replace(':', ' h ') + ' · ' : '') + (j.sujet || '')) + '</span>'; }).join('') + '</' + bal + '>';
    }).join('');
    var tout = (d.semaines || []).filter(function (s) { return s.au >= auj; }).map(function (s) {
      var tf = (s.temps_forts || []).length ? '<p class="mkf-tf">' + s.temps_forts.map(esc).join(' · ') + '</p>' : '';
      var li = (s.jours || []).filter(function (j) { return j.pilier !== '-'; }).map(function (j) {
        var c = PIL[j.pilier] || PIL['-'];
        var txt = j.texte ? '<details><summary>Voir le texte</summary><pre>' + esc(j.texte) + (j.premier_commentaire ? '\n\nPremier commentaire : ' + esc(j.premier_commentaire) : '') + '</pre></details>' : '';
        return '<li data-mkf-li="' + esc(j.date) + '" style="--c:' + c[1] + '"><b>' + esc(nomJour(j.date) + ' ' + jm(j.date)) + (j.heure ? ' · ' + esc(j.heure.replace(':', ' h ')) : '') + '</b> · ' + esc(c[0]) + ' · ' + esc(j.sujet || '') +
          (j.format ? ' <span class="doux">(' + esc(j.format) + ')</span>' : '') + (j.statut ? ' <span class="doux">· ' + esc(j.statut) + '</span>' : '') + txt + '</li>';
      }).join('');
      return '<h3>Du ' + esc(jm(s.du)) + ' au ' + esc(jm(s.au)) + ' · ' + esc(s.theme || '') + '</h3>' + tf + '<ul>' + li + '</ul>';
    }).join('');
    el.innerHTML = '<section class="mkf" aria-label="Calendrier Facebook">' +
      '<div class="mkf-haut"><span class="mkm-titre">Facebook · ' + esc(d.periode || '') + '</span>' +
      '<span class="mkf-leg"><span style="--c:#2F7D5B">Actu sourcée</span><span style="--c:#163657">Info FLORE</span><span style="--c:#C2547E">Parler au public</span></span>' +
      '<span class="mkm-maj">Mis à jour le ' + esc(quand(d.maj_le)) + '</span>' +
      '<button type="button" class="mkm-b" aria-expanded="' + fbOuvert + '" aria-controls="mkf-tout">' + (fbOuvert ? 'Masquer le calendrier' : 'Tout le calendrier') + '</button></div>' +
      '<div class="mkf-sem">' + (cases || '<div class="mkm-vide">Rien de prévu dans les 7 jours.</div>') + '</div>' +
      '<div class="mkf-tout" id="mkf-tout"' + (fbOuvert ? '' : ' hidden') + '>' + (d.dosage ? '<p class="mkf-tf">' + esc(d.dosage) + '</p>' : '') + tout + '</div>' +
      '</section>';
    var b = el.querySelector('.mkm-b'), det = el.querySelector('#mkf-tout');
    el.querySelectorAll('[data-mkf-jour]').forEach(function (jr) {
      jr.addEventListener('click', function () {
        if (det.hidden) b.click();
        var li = det.querySelector('[data-mkf-li="' + jr.getAttribute('data-mkf-jour') + '"]'); if (!li) return;
        det.querySelectorAll('li.mkf-vu').forEach(function (x) { x.classList.remove('mkf-vu'); });
        li.classList.add('mkf-vu');
        var plus = li.querySelector('details'); if (plus) plus.open = true;
        li.scrollIntoView({ block: 'center' });
      });
    });
    b.addEventListener('click', function () {
      fbOuvert = det.hidden; det.hidden = !fbOuvert;
      b.setAttribute('aria-expanded', String(fbOuvert));
      b.textContent = fbOuvert ? 'Masquer le calendrier' : 'Tout le calendrier';
    });
  }

  function bande(el) {
    if (!el) return;
    style();
    el.classList.add('mkm-hote');
    el.innerHTML = '<div class="mk-meta"></div><div class="mk-fb"></div>';
    bandeMeta(el.querySelector('.mk-meta'));
    bandeFacebook(el.querySelector('.mk-fb'));
  }
  window.QG_MARKETING = { bande: bande };
})();
