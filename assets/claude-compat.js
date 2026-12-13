// FLORE 2027 · QG · Couche de compatibilité des outils (CONSIGNES_OUTILS_QG.md, section 3)
// Chargée en tête de chaque outil, dans un cadre de même origine que le QG. Recrée window.claude.use(nom)
// des artefacts claude.ai, branché sur la base Supabase avec la session du QG.
// La sécurité reste faite par la base (RLS) : ce fichier ne contient ni donnée ni droit, il ne fait que traduire.
(function () {
  'use strict';

  var O = window.FLORE_OUTIL || {};
  var parent = window.parent !== window ? window.parent : null;
  var api = null, QG = null;
  try { api = parent && parent.FLORE_API; QG = parent && parent.QG; } catch (e) { api = null; }
  var client = api && api.client;
  var ID = O.id || '';
  var DROITS = O.droits || {};
  if (ID && !DROITS[ID]) DROITS[ID] = { lecture: true, ecriture: !!O.ecriture };
  var CODE_REFUS = O.refus || 'not_granted';

  // Thème FLORE commun (assets/outils-theme.css, chargé par outils.js juste après ce fichier) :
  // l'identifiant de l'outil sert aux réglages qui lui sont propres ; le thème clair du Dashboard est imposé
  // (les outils claude.ai passent sinon en sombre quand l'ordinateur est en mode sombre).
  try {
    var racineDoc = document.documentElement;
    if (ID) racineDoc.setAttribute('data-flore-outil', ID);
    racineDoc.setAttribute('data-theme', 'light');
  } catch (e) { /* document déjà parti */ }

  function copie(v) { return v === undefined ? undefined : JSON.parse(JSON.stringify(v)); }
  function erreur(code, message) { var e = new Error(message || code); e.code = code; return e; }
  function refus() { return erreur(CODE_REFUS, 'Accès en lecture seule : rien n\'est enregistré.'); }
  function peutEcrire(outil) { return !!(DROITS[outil] && DROITS[outil].ecriture); }
  function traduire(e) {
    var c = e && (e.code || ''), m = (e && e.message) || '';
    if (c === '42501' || /row-level security|permission denied|IBAN/i.test(m)) return refus();
    if (c === '23514' || c === '22P02' || c === '23502') return erreur('invalid_argument', m);
    if (/fetch|network|load failed/i.test(m)) return erreur('unavailable', 'Connexion impossible pour l\'instant.');
    return erreur(c || 'unknown', m);
  }
  function signaler(type, detail) {
    try { if (parent && parent.QG_OUTILS && parent.QG_OUTILS.signal) parent.QG_OUTILS.signal(ID, type, detail); } catch (e) { /* QG absent */ }
  }

  // ================================================================== Stockage local
  // Les clés « à synchroniser » (O.sync, un * final pour un préfixe) sont recopiées dans outils_docs
  // (chemin « _local », doc_id = la clé) ; les autres restent dans ce navigateur, préfixées par l'outil.
  // Les champs privés (O.prive, ex. l'IBAN de la note de frais) ne quittent jamais ce navigateur.
  var SYNC = O.sync || [], PRIVE = O.prive || {};
  var memo = {}, connues = {}, minuteurs = {}, enVol = {}, aRenvoyer = {};
  Object.keys(O.local || {}).forEach(function (k) { memo[k] = O.local[k].v; connues[k] = O.local[k].version || 0; });
  function estSync(k) {
    return SYNC.some(function (m) { return m.charAt(m.length - 1) === '*' ? k.indexOf(m.slice(0, -1)) === 0 : k === m; });
  }
  function encoder(k, s) {
    var v;
    try { v = JSON.parse(s); } catch (e) { return { texte: s }; }
    if (PRIVE[k] && v && typeof v === 'object' && !Array.isArray(v)) PRIVE[k].forEach(function (champ) { delete v[champ]; });
    return { valeur: v };
  }
  function decoder(d) {
    if (!d || typeof d !== 'object') return null;
    if (Object.prototype.hasOwnProperty.call(d, 'valeur')) return JSON.stringify(d.valeur);
    if (typeof d.texte === 'string') return d.texte;
    return null;
  }

  function Stockage(vrai, prefixe, avecSync) {
    function cles() {
      var l = [];
      try { for (var i = 0; i < vrai.length; i++) { var k = vrai.key(i); if (k && k.indexOf(prefixe) === 0 && k.indexOf(prefixe + '!prive:') !== 0) l.push(k.slice(prefixe.length)); } } catch (e) { /* indisponible */ }
      if (avecSync) Object.keys(memo).forEach(function (k) { if (l.indexOf(k) < 0) l.push(k); });
      return l;
    }
    var s = {
      getItem: function (k) {
        k = String(k);
        if (avecSync && estSync(k)) {
          if (!Object.prototype.hasOwnProperty.call(memo, k)) return null;
          var v = memo[k];
          if (PRIVE[k]) {
            try {
              var p = JSON.parse(vrai.getItem(prefixe + '!prive:' + k) || 'null'), o = JSON.parse(v);
              if (p && o && typeof o === 'object') { Object.keys(p).forEach(function (c) { o[c] = p[c]; }); v = JSON.stringify(o); }
            } catch (e) { /* valeur non JSON */ }
          }
          return v;
        }
        try { return vrai.getItem(prefixe + k); } catch (e) { return null; }
      },
      setItem: function (k, v) {
        k = String(k); v = String(v);
        if (avecSync && estSync(k)) {
          if (PRIVE[k]) {
            try {
              var o = JSON.parse(v), p = {};
              if (o && typeof o === 'object') { PRIVE[k].forEach(function (c) { if (c in o) p[c] = o[c]; }); vrai.setItem(prefixe + '!prive:' + k, JSON.stringify(p)); }
            } catch (e) { /* valeur non JSON */ }
          }
          if (memo[k] === v) return;
          memo[k] = v; planifierEnvoi(k);
          return;
        }
        vrai.setItem(prefixe + k, v);
      },
      removeItem: function (k) {
        k = String(k);
        if (avecSync && estSync(k)) { if (Object.prototype.hasOwnProperty.call(memo, k)) { delete memo[k]; planifierEnvoi(k); } return; }
        try { vrai.removeItem(prefixe + k); } catch (e) { /* rien */ }
      },
      clear: function () { cles().forEach(function (k) { s.removeItem(k); }); },
      key: function (i) { var l = cles(); return i >= 0 && i < l.length ? l[i] : null; }
    };
    Object.defineProperty(s, 'length', { get: function () { return cles().length; } });
    return s;
  }
  function remplacer(nom, valeur) {
    try { Object.defineProperty(window, nom, { value: valeur, configurable: true, enumerable: true, writable: false }); } catch (e) { /* navigateur ancien */ }
  }
  try {
    var prefixe = 'flore-outil:' + ID + ':';
    remplacer('localStorage', Stockage(window.localStorage, prefixe, true));
    remplacer('sessionStorage', Stockage(window.sessionStorage, prefixe, false));
  } catch (e) { /* stockage indisponible : les outils savent s'en passer */ }

  function planifierEnvoi(k) {
    clearTimeout(minuteurs[k]);
    minuteurs[k] = setTimeout(function () { delete minuteurs[k]; envoyer(k); }, 600);
  }
  var signaleLecture = false;
  async function envoyer(k) {
    if (!client || !ID) return;
    if (!peutEcrire(ID)) { if (!signaleLecture) { signaleLecture = true; signaler('lecture-seule'); } return; }
    if (enVol[k]) { aRenvoyer[k] = true; return; }
    enVol[k] = true;
    try {
      var r;
      if (Object.prototype.hasOwnProperty.call(memo, k)) {
        // Jamais d'écrasement silencieux (13/12/2026) : on n'écrit que sur la version qu'on a lue. Si un collègue a enregistré
        // entre-temps, sa version est gardée, la nôtre est mise de côté (chemin « _conflits ») et l'outil se recharge.
        var dn = encoder(k, memo[k]);
        if (connues[k]) r = await client.from('outils_docs').update({ donnees: dn }).eq('outil', ID).eq('chemin', '_local').eq('doc_id', k).eq('version', connues[k]).select('version');
        else r = await client.from('outils_docs').insert({ outil: ID, chemin: '_local', doc_id: k, donnees: dn }).select('version');
        var doublon = r.error && (r.error.code === '23505' || /duplicate|unique/i.test(r.error.message || ''));
        if (r.error && !doublon) throw r.error;
        if (doublon || !r.data || !r.data.length) {
          var ex = await client.from('outils_docs').select('version').eq('outil', ID).eq('chemin', '_local').eq('doc_id', k).maybeSingle();
          if (!doublon && !(ex.data)) { r = await client.from('outils_docs').insert({ outil: ID, chemin: '_local', doc_id: k, donnees: dn }).select('version'); if (r.error) throw r.error; }
          else if (!doublon && ex.data && ex.data.version === connues[k]) throw Object.assign(new Error('Accès refusé.'), { code: '42501' });
          else {
            await client.from('outils_docs').insert({ outil: ID, chemin: '_conflits', doc_id: k + '@' + new Date().toISOString(), donnees: dn });
            delete memo[k]; connues[k] = 0;
            await verifierLocal();
            signaler('conflit');
            return;
          }
        }
        if (r.data && r.data[0]) connues[k] = r.data[0].version;
      } else {
        r = await client.from('outils_docs').delete().eq('outil', ID).eq('chemin', '_local').eq('doc_id', k);
        if (r.error) throw r.error;
        delete connues[k];
      }
      signaler('enregistre');
    } catch (e) {
      var t = traduire(e);
      if (t.code === CODE_REFUS) { if (!signaleLecture) { signaleLecture = true; signaler('lecture-seule'); } }
      else signaler('echec', t.message);
    } finally {
      enVol[k] = false;
      if (aRenvoyer[k]) { delete aRenvoyer[k]; envoyer(k); }
    }
  }
  function enAttente() { return Object.keys(minuteurs).length + Object.keys(enVol).filter(function (k) { return enVol[k]; }).length; }

  // Une clé synchronisée modifiée ailleurs (autre personne, autre navigateur) : le QG recharge l'outil
  async function verifierLocal() {
    if (!client || !SYNC.length) return;
    var r = await client.from('outils_docs').select('doc_id,donnees,version').eq('outil', ID).eq('chemin', '_local');
    if (r.error || !r.data) return;
    var change = false, vus = {};
    r.data.forEach(function (ligne) {
      var k = ligne.doc_id; vus[k] = true;
      if (minuteurs[k] || enVol[k]) return;
      if ((ligne.version || 0) <= (connues[k] || 0)) return;
      connues[k] = ligne.version;
      var v = decoder(ligne.donnees);
      if (v !== null && v !== memo[k]) { memo[k] = v; change = true; }
    });
    Object.keys(connues).forEach(function (k) {
      if (!vus[k] && !minuteurs[k] && !enVol[k] && Object.prototype.hasOwnProperty.call(memo, k)) { delete memo[k]; delete connues[k]; change = true; }
    });
    if (change) signaler('maj-distante');
  }

  // ================================================================== Liens internes (#…)
  // La balise base pointe vers /outils-assets/<id>/ : un lien « #postes » partirait vers cette adresse.
  // Il reste dans la page, comme dans l'artefact (sauf si l'outil gère déjà le clic lui-même).
  window.addEventListener('click', function (ev) {
    if (ev.defaultPrevented || ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
    var a = ev.target && ev.target.closest ? ev.target.closest('a[href]') : null;
    if (!a || (a.target && a.target !== '_self')) return;
    var h = a.getAttribute('href') || '';
    if (h.charAt(0) !== '#') return;
    ev.preventDefault();
    if (h.length > 1 && location.hash !== h) location.hash = h;
  });

  // ================================================================== Fichiers de l'outil rangés dans la base
  // (ex. site/global.json d'ImplantCAD) : servis à fetch() comme s'ils étaient à côté de la page.
  var FICHIERS = O.fichiers || [];
  if (FICHIERS.length && window.fetch && O.base) {
    var fetchOrigine = window.fetch.bind(window);
    window.fetch = function (entree, init) {
      try {
        var brut = typeof entree === 'string' ? entree : (entree && entree.url) || String(entree);
        var u = new URL(brut, O.base);
        if (u.href.indexOf(O.base) === 0) {
          var rel = decodeURIComponent(u.pathname.slice(new URL(O.base).pathname.length));
          if (FICHIERS.indexOf(rel) >= 0) return lireFichier(rel);
        }
      } catch (e) { /* adresse ordinaire */ }
      return fetchOrigine(entree, init);
    };
  }
  async function lireFichier(rel) {
    var r = client ? await client.from('outils_docs').select('donnees').eq('outil', ID).eq('chemin', '_fichiers').eq('doc_id', rel).maybeSingle() : { data: null };
    var d = r && r.data && r.data.donnees;
    if (!d) return new Response('', { status: 404, statusText: 'Not Found' });
    var corps = d.texte;
    if (typeof d.base64 === 'string') { var b = atob(d.base64), u8 = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u8[i] = b.charCodeAt(i); corps = u8; }
    return new Response(corps, { status: 200, headers: { 'Content-Type': d.type || 'application/octet-stream' } });
  }

  // ================================================================== db : collections et documents
  var cacheCollections = {};   // outil|chemin -> { versions: {doc_id: version}, lignes: [...] }
  function cle(outil, chemin) { return outil + '|' + chemin; }
  var CHEMIN_OK = /^[A-Za-z0-9_][A-Za-z0-9_.-]{0,99}$/;
  function segments(p) { return String(p || '').split('/').filter(function (x) { return x !== ''; }); }
  function idAuto() {
    var a = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789', s = '', t = new Uint8Array(20);
    (window.crypto || window.msCrypto).getRandomValues(t);
    for (var i = 0; i < 20; i++) s += a.charAt(t[i] % 62);
    return s;
  }
  function valeurChamp(donnees, id, champ) {
    if (champ === '__name__' || (champ === 'id' && donnees && !('id' in donnees))) return id;
    return String(champ).split('.').reduce(function (v, p) { return v == null ? undefined : v[p]; }, donnees);
  }
  function comparable(v) {
    if (typeof v === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(v)) { var t = Date.parse(v); if (!isNaN(t)) return t; }
    if (v && typeof v === 'object' && typeof v.seconds === 'number') return v.seconds * 1000;
    return v;
  }
  function comparer(a, b) {
    a = comparable(a); b = comparable(b);
    if (a === b) return 0;
    if (a === undefined || a === null) return -1;
    if (b === undefined || b === null) return 1;
    if (typeof a === 'number' && typeof b === 'number') return a < b ? -1 : 1;
    if (typeof a === 'boolean' && typeof b === 'boolean') return a ? 1 : -1;
    if (typeof a === 'number') return -1;
    if (typeof b === 'number') return 1;
    return String(a) < String(b) ? -1 : (String(a) > String(b) ? 1 : 0);
  }
  function filtre(f, ligne) {
    var v = valeurChamp(ligne.donnees, ligne.doc_id, f.champ), x = f.valeur;
    switch (f.op) {
      case '==': return JSON.stringify(v) === JSON.stringify(x);
      case '!=': return v !== undefined && JSON.stringify(v) !== JSON.stringify(x);
      case '<': return v !== undefined && comparer(v, x) < 0;
      case '<=': return v !== undefined && comparer(v, x) <= 0;
      case '>': return v !== undefined && comparer(v, x) > 0;
      case '>=': return v !== undefined && comparer(v, x) >= 0;
      case 'in': return Array.isArray(x) && x.some(function (y) { return JSON.stringify(y) === JSON.stringify(v); });
      case 'not-in': return v !== undefined && Array.isArray(x) && !x.some(function (y) { return JSON.stringify(y) === JSON.stringify(v); });
      case 'array-contains': return Array.isArray(v) && v.some(function (y) { return JSON.stringify(y) === JSON.stringify(x); });
      case 'array-contains-any': return Array.isArray(v) && Array.isArray(x) && v.some(function (y) { return x.some(function (z) { return JSON.stringify(y) === JSON.stringify(z); }); });
      default: return true;
    }
  }

  // Lecture d'une collection : d'abord la liste légère (doc_id, version), puis seulement les documents qui ont changé
  async function lireCollection(outil, chemin) {
    if (!client) throw erreur('unavailable', 'Base indisponible');
    var r = await client.from('outils_docs').select('doc_id,version').eq('outil', outil).eq('chemin', chemin).order('cree_le').order('doc_id');
    if (r.error) throw traduire(r.error);
    var c = cacheCollections[cle(outil, chemin)] || { versions: {}, lignes: {} };
    var manquants = r.data.filter(function (l) { return c.versions[l.doc_id] !== l.version; }).map(function (l) { return l.doc_id; });
    for (var i = 0; i < manquants.length; i += 40) {
      var lot = manquants.slice(i, i + 40);
      var d = await client.from('outils_docs').select('doc_id,donnees,version').eq('outil', outil).eq('chemin', chemin).in('doc_id', lot);
      if (d.error) throw traduire(d.error);
      d.data.forEach(function (l) { c.versions[l.doc_id] = l.version; c.lignes[l.doc_id] = l; });
    }
    var garde = {};
    var lignes = r.data.map(function (l) { garde[l.doc_id] = true; return c.lignes[l.doc_id] || { doc_id: l.doc_id, donnees: {}, version: l.version }; });
    Object.keys(c.lignes).forEach(function (k) { if (!garde[k]) { delete c.lignes[k]; delete c.versions[k]; } });
    cacheCollections[cle(outil, chemin)] = c;
    return lignes;
  }
  async function lireDoc(outil, chemin, id) {
    if (!client) throw erreur('unavailable', 'Base indisponible');
    var r = await client.from('outils_docs').select('doc_id,donnees,version').eq('outil', outil).eq('chemin', chemin).eq('doc_id', id).maybeSingle();
    if (r.error) throw traduire(r.error);
    return r.data;
  }

  function InstantDoc(ref, ligne) {
    this.id = ref.id; this.ref = ref; this.exists = !!ligne;
    this.metadata = { fromCache: false, hasPendingWrites: false };
    this._d = ligne ? ligne.donnees : undefined;
    this._v = ligne ? ligne.version : 0;
  }
  InstantDoc.prototype.data = function () { return copie(this._d); };
  InstantDoc.prototype.get = function (champ) { return copie(valeurChamp(this._d, this.id, champ)); };

  function InstantRequete(docs) {
    this.docs = docs; this.size = docs.length; this.empty = docs.length === 0;
    this.metadata = { fromCache: false, hasPendingWrites: false };
  }
  InstantRequete.prototype.forEach = function (fn, ceci) { this.docs.forEach(fn, ceci); };
  InstantRequete.prototype.docChanges = function () { return this.docs.map(function (d, i) { return { type: 'added', doc: d, oldIndex: -1, newIndex: i }; }); };

  function Requete(outil, chemin, filtres, tris, max) {
    this.outil = outil; this.chemin = chemin; this.path = chemin.split('.').join('/'); this.id = chemin.split('.').pop();
    this._f = filtres || []; this._t = tris || []; this._n = max == null ? null : max;
  }
  Requete.prototype.where = function (champ, op, valeur) { return new Requete(this.outil, this.chemin, this._f.concat([{ champ: champ, op: op, valeur: valeur }]), this._t, this._n); };
  Requete.prototype.orderBy = function (champ, sens) { return new Requete(this.outil, this.chemin, this._f, this._t.concat([{ champ: champ, desc: /^desc/i.test(sens || '') }]), this._n); };
  Requete.prototype.limit = function (n) { return new Requete(this.outil, this.chemin, this._f, this._t, Math.max(0, n | 0)); };
  Requete.prototype.doc = function (id) { return new RefDoc(this.outil, this.chemin, id == null ? idAuto() : String(id)); };
  Requete.prototype.add = async function (donnees) { var ref = this.doc(); await ref.set(donnees); return ref; };
  Requete.prototype._appliquer = function (lignes) {
    var q = this;
    var l = lignes.filter(function (x) { return q._f.every(function (f) { return filtre(f, x); }); });
    if (q._t.length) {
      l = l.map(function (x, i) { return { x: x, i: i }; }).sort(function (a, b) {
        for (var k = 0; k < q._t.length; k++) {
          var t = q._t[k], c = comparer(valeurChamp(a.x.donnees, a.x.doc_id, t.champ), valeurChamp(b.x.donnees, b.x.doc_id, t.champ));
          if (c) return t.desc ? -c : c;
        }
        return a.i - b.i;
      }).map(function (y) { return y.x; });
    }
    if (q._n !== null) l = l.slice(0, q._n);
    return new InstantRequete(l.map(function (x) { return new InstantDoc(new RefDoc(q.outil, q.chemin, x.doc_id), x); }));
  };
  Requete.prototype.get = async function () { return this._appliquer(await lireCollection(this.outil, this.chemin)); };
  Requete.prototype.onSnapshot = function (a, b, c) { return ecouter(this, a, b, c); };

  function RefDoc(outil, chemin, id) {
    this.outil = outil; this.chemin = chemin; this.id = id;
    this.path = chemin.split('.').join('/') + '/' + id;
    this.parent = new Requete(outil, chemin);
  }
  RefDoc.prototype.collection = function (sous) { return new Requete(this.outil, this.chemin + '.' + this.id + '.' + segments(sous).join('.')); };
  RefDoc.prototype.get = async function () { return new InstantDoc(this, await lireDoc(this.outil, this.chemin, this.id)); };
  RefDoc.prototype.onSnapshot = function (a, b, c) { return ecouter(this, a, b, c); };
  RefDoc.prototype.set = async function (donnees, options) {
    if (!peutEcrire(this.outil)) throw refus();
    var d = copie(donnees || {});
    if (options && (options.merge || options.mergeFields)) {
      var actuel = await lireDoc(this.outil, this.chemin, this.id);
      d = fusion(actuel ? actuel.donnees : {}, d);
    }
    var r = await client.from('outils_docs').upsert({ outil: this.outil, chemin: this.chemin, doc_id: this.id, donnees: d }, { onConflict: 'outil,chemin,doc_id' }).select('version');
    if (r.error) throw traduire(r.error);
    if (!r.data || !r.data.length) throw refus();
    apresEcriture(this.outil);
  };
  RefDoc.prototype.update = async function (champs) {
    if (!peutEcrire(this.outil)) throw refus();
    for (var essai = 0; essai < 4; essai++) {
      var actuel = await lireDoc(this.outil, this.chemin, this.id);
      if (!actuel) throw erreur('not_found', 'Document introuvable');
      var d = copie(actuel.donnees) || {};
      Object.keys(champs || {}).forEach(function (k) {
        var parties = k.split('.'), o = d;
        for (var i = 0; i < parties.length - 1; i++) { if (!o[parties[i]] || typeof o[parties[i]] !== 'object') o[parties[i]] = {}; o = o[parties[i]]; }
        o[parties[parties.length - 1]] = copie(champs[k]);
      });
      var r = await client.from('outils_docs').update({ donnees: d }).eq('outil', this.outil).eq('chemin', this.chemin).eq('doc_id', this.id).eq('version', actuel.version).select('version');
      if (r.error) throw traduire(r.error);
      if (r.data && r.data.length) { apresEcriture(this.outil); return; }
    }
    throw erreur('aborted', 'Le document a changé pendant l\'enregistrement. Réessayez.');
  };
  RefDoc.prototype.delete = async function () {
    if (!peutEcrire(this.outil)) throw refus();
    var r = await client.from('outils_docs').delete().eq('outil', this.outil).eq('chemin', this.chemin).eq('doc_id', this.id);
    if (r.error) throw traduire(r.error);
    apresEcriture(this.outil);
  };
  function fusion(a, b) {
    if (!a || typeof a !== 'object' || Array.isArray(a) || !b || typeof b !== 'object' || Array.isArray(b)) return b;
    var r = copie(a);
    Object.keys(b).forEach(function (k) { r[k] = fusion(r[k], b[k]); });
    return r;
  }

  function Db(outil) { this._outil = outil; }
  Db.prototype.collection = function (chemin) {
    var s = segments(chemin);
    if (!s.length || s.length % 2 === 0) throw erreur('invalid_argument', 'Chemin de collection invalide : ' + chemin);
    var c = s.join('.');
    if (!CHEMIN_OK.test(c)) throw erreur('invalid_argument', 'Chemin de collection invalide : ' + chemin);
    return new Requete(this._outil, c);
  };
  Db.prototype.doc = function (chemin) {
    var s = segments(chemin);
    if (s.length < 2 || s.length % 2 === 1) throw erreur('invalid_argument', 'Chemin de document invalide : ' + chemin);
    var c = s.slice(0, -1).join('.');
    if (!CHEMIN_OK.test(c)) throw erreur('invalid_argument', 'Chemin de document invalide : ' + chemin);
    return new RefDoc(this._outil, c, s[s.length - 1]);
  };
  // Documents d'un autre outil (ex. Artistes lit le rider technique et, si la personne y a droit, le budget)
  Db.prototype.outil = function (id) { return new Db(String(id)); };

  // ================================================================== Écoutes en direct
  var ecoutes = [], canaux = {}, enDirect = {}, attente = {};
  function ecouter(cible, a, b, c) {
    var suite, err;
    if (typeof a === 'function') { suite = a; err = b; }
    else if (a && typeof a === 'object' && typeof a.next === 'function') { suite = a.next.bind(a); err = a.error && a.error.bind(a); }
    else { suite = typeof b === 'function' ? b : (b && b.next); err = typeof b === 'function' ? c : (b && b.error); }
    var e = { cible: cible, suite: suite, err: err, signature: null, vivante: true, premiere: true };
    ecoutes.push(e);
    abonner(cible.outil);
    tirer(e);
    return function () { e.vivante = false; ecoutes = ecoutes.filter(function (x) { return x !== e; }); };
  }
  async function tirer(e) {
    if (!e.vivante) return;
    try {
      var instant, signature;
      if (e.cible instanceof RefDoc) {
        var l = await lireDoc(e.cible.outil, e.cible.chemin, e.cible.id);
        instant = new InstantDoc(e.cible, l); signature = l ? String(l.version) : 'absent';
      } else {
        instant = await e.cible.get();
        signature = instant.docs.map(function (d) { return d.id + ':' + d._v; }).join(',');
      }
      if (!e.vivante || signature === e.signature) return;
      e.signature = signature; e.premiere = false;
      e.suite && e.suite(instant);
    } catch (x) {
      if (e.premiere && e.err) { e.premiere = false; e.err(x); }
    }
  }
  function rafraichir(outil) {
    clearTimeout(attente[outil]);
    attente[outil] = setTimeout(function () {
      ecoutes.filter(function (e) { return e.cible.outil === outil; }).forEach(tirer);
      if (outil === ID) verifierLocal().catch(function () { /* réessai au prochain signal */ });
    }, 120);
  }
  function apresEcriture(outil) { rafraichir(outil); }
  function abonner(outil) {
    if (!client || canaux[outil]) return;
    try {
      canaux[outil] = client.channel('flore-outil-' + outil + '-' + idAuto().slice(0, 8))
        .on('postgres_changes', { event: '*', schema: 'public', table: 'outils_docs', filter: 'outil=eq.' + outil }, function () { rafraichir(outil); })
        // Les suppressions ne sont pas filtrables côté temps réel : elles n'apportent que l'identifiant de la ligne
        .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'outils_docs' }, function () { rafraichir(outil); })
        .subscribe(function (etat) { enDirect[outil] = etat === 'SUBSCRIBED'; });
    } catch (e) { canaux[outil] = null; }
  }
  // Filet de sécurité si le temps réel est coupé : relecture régulière, et au retour sur l'onglet
  setInterval(function () {
    if (document.visibilityState !== 'visible') return;
    Object.keys(canaux).forEach(function (o) { if (!enDirect[o]) rafraichir(o); });
  }, 10000);
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') Object.keys(canaux).forEach(rafraichir); });
  if (SYNC.length && ID) abonner(ID);

  // ================================================================== Autres capacités
  var telechargements = {
    save: function (o) {
      return new Promise(function (ok, ko) {
        try {
          o = o || {};
          var nom = String(o.filename || 'fichier'), d = o.data;
          var type = o.mimeType || o.type || (/\.pdf$/i.test(nom) ? 'application/pdf' : /\.csv$/i.test(nom) ? 'text/csv;charset=utf-8' : /\.json$/i.test(nom) ? 'application/json' : /\.svg$/i.test(nom) ? 'image/svg+xml' : /\.png$/i.test(nom) ? 'image/png' : /\.xlsx$/i.test(nom) ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : /\.zip$/i.test(nom) ? 'application/zip' : 'application/octet-stream');
          var blob = d instanceof Blob ? d : new Blob([d == null ? '' : d], { type: type });
          var url = URL.createObjectURL(blob), a = document.createElement('a');
          a.href = url; a.download = nom; a.rel = 'noopener'; a.style.display = 'none';
          (document.body || document.documentElement).appendChild(a); a.click();
          setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 4000);
          ok({ ok: true, filename: nom });
        } catch (e) { ko(erreur('unavailable', 'Téléchargement impossible')); }
      });
    }
  };
  var moi = (QG && QG.moi) || {};
  var utilisateur = {
    id: function () { return Promise.resolve(O.uid || null); },
    me: function () { return Promise.resolve({ id: O.uid || null, email: moi.email || null, name: moi.email || null, admin: !!moi.admin }); },
    isOwner: function () { return Promise.resolve(!!moi.admin); },
    canEdit: function () { return Promise.resolve(peutEcrire(ID)); },
    can: function (nom) {
      nom = String(nom || '');
      if (/write|edit|ecriture/i.test(nom)) return Promise.resolve(peutEcrire(ID));
      if (/read|lecture/i.test(nom)) return Promise.resolve(true);
      if (/owner|admin/i.test(nom)) return Promise.resolve(!!moi.admin);
      return Promise.resolve(['db', 'downloads', 'user'].indexOf(nom) >= 0);
    }
  };
  var artefact = {
    publish: function () { return Promise.reject(erreur('not_granted', 'Publication indisponible dans le Dashboard')); }
  };

  // Emplacements du plan (table du QG) pour ImplantCAD : lecture et écoute en direct (noms sur les stands)
  var desabonnements = [];
  function emplacements() {
    var E = null;
    try { E = parent && parent.FLORE_EMPL && parent.FLORE_EMPL.pourOutil(); } catch (e) { E = null; }
    if (!E) return null;
    return {
      droits: function () { return copie(E.droits()); },
      lire: function () { return E.lire().then(copie); },
      noms: function () { return E.noms().then(copie); },
      ecouter: function (fn) { var d = E.ecouter(function (l) { fn(copie(l)); }); desabonnements.push(d); return d; },
      deriver: function (objets) { return copie(E.deriver(copie(objets))); }
    };
  }

  // Implantation en vigueur (assets/plan.js) pour ImplantCAD, Plan FLORE 2027 et Scène 3D : une seule source,
  // légende commune, publication depuis ImplantCAD, liens d'une vue à l'autre et vers la fiche de la structure
  function plan() {
    var P = null;
    try { P = parent && parent.FLORE_PLAN && parent.FLORE_PLAN.pourOutil(ID); } catch (e) { P = null; }
    if (!P) return null;
    return {
      legende: copie(P.legende),
      droits: function () { return copie(P.droits()); },
      etat: function () { return P.etat(); },
      entete: function () { return P.entete().then(copie); },
      lire: function () { return P.lire().then(copie); },
      emplacements: function () { return P.emplacements().then(copie); },
      noms: function () { return P.noms().then(copie); },
      ecouter: function (fn) { var d = P.ecouter(function (x) { fn(copie(x)); }); desabonnements.push(d); return d; },
      publier: function (p, simuler) { return P.publier(copie(p), !!simuler).then(copie); },
      deriver: function (objets) { return copie(P.deriver(copie(objets))); },
      focus: function () { return P.focus(); },
      surFocus: function (fn) { var d = P.surFocus(fn); desabonnements.push(d); return d; },
      aller: function (vue, num) { P.aller(String(vue), num == null ? null : String(num)); },
      vues: function () { return copie(P.vues()); },
      ouvrirExposant: function (id) { P.ouvrirExposant(String(id)); },
      zones: function () { return P.zones().then(copie); },
      zonesEtat: function () { return P.zonesEtat(); },
      zonesDepuisObjets: function (objets) { return copie(P.zonesDepuisObjets(copie(objets))); },
      ajouterZone: function (z) { return P.ajouterZone(copie(z)).then(copie); }
    };
  }

  // ================================================================== Socle commun (tables partagées par tous les outils)
  // claude.use('flore.base') : lire, ajouter, modifier, écouter les tables communes avec la session du QG.
  // La base décide (RLS) : un outil ne voit et n'écrit que ce que la personne connectée a le droit de voir et d'écrire.
  var TABLES_BASE = ['partenaires', 'partenaires_docs', 'partenaires_docs_versions', 'livrables', 'invites', 'artistes',
    'artistes_couts', 'budget_lignes', 'emplacements', 'exposants'];
  function baseCommune() {
    if (!client) return null;
    function verifier(t) { if (TABLES_BASE.indexOf(t) < 0) throw erreur('invalid_argument', 'Table inconnue : ' + t); }
    function res(r) { if (r.error) throw traduire(r.error); return copie(r.data); }
    function filtrer(q, egal) { Object.keys(egal || {}).forEach(function (k) { q = q.eq(k, egal[k]); }); return q; }
    return {
      precharge: copie(O.commun || {}),
      lire: function (table, o) {
        verifier(table); o = o || {};
        var q = filtrer(client.from(table).select(o.colonnes || '*'), o.egal);
        if (o.ordre) q = q.order(o.ordre, { ascending: o.decroissant ? false : true });
        return q.then(res);
      },
      ajouter: function (table, lignes) { verifier(table); return client.from(table).insert(copie(lignes)).select().then(res); },
      modifier: function (table, egal, champs) {
        verifier(table);
        return filtrer(client.from(table).update(copie(champs)), egal).select().then(function (r) {
          var d = res(r); if (!d.length) throw refus(); signaler('ecriture', { table: table }); return d;
        });
      },
      supprimer: function (table, egal) { verifier(table); return filtrer(client.from(table).delete(), egal).select().then(res); },
      reel: function () { return client.rpc('budget_reel').then(res); },
      ecouter: function (table, fn) {
        verifier(table);
        var ch = client.channel('base-' + ID + '-' + table + '-' + Math.random().toString(36).slice(2))
          .on('postgres_changes', { event: '*', schema: 'public', table: table }, function (p) {
            fn(copie({ type: p.eventType, nouveau: p.new, ancien: p.old }));
          }).subscribe();
        var d = function () { try { client.removeChannel(ch); } catch (e) { /* déjà fermé */ } };
        desabonnements.push(d); return d;
      }
    };
  }

  var racine = client ? new Db(ID) : null;
  window.claude = {
    use: function (nom) {
      switch (String(nom)) {
        case 'db': return Promise.resolve(racine);
        case 'downloads': return Promise.resolve(telechargements);
        case 'user': return Promise.resolve(utilisateur);
        case 'artifact': return Promise.resolve(artefact);
        case 'flore.emplacements': return Promise.resolve(emplacements());
        case 'flore.plan': return Promise.resolve(plan());
        case 'flore.base': return Promise.resolve(baseCommune());
        default: return Promise.resolve(null);
      }
    }
  };

  // Pour le QG : avant de fermer l'outil, envoyer tout de suite ce qui attend, puis couper le temps réel
  window.FLORE_COMPAT = {
    enAttente: enAttente,
    vider: function () {
      Object.keys(minuteurs).forEach(function (k) { clearTimeout(minuteurs[k]); delete minuteurs[k]; envoyer(k); });
    },
    fermer: function () {
      this.vider();
      ecoutes.forEach(function (e) { e.vivante = false; }); ecoutes = [];
      desabonnements.forEach(function (d) { try { d(); } catch (e) { /* déjà parti */ } }); desabonnements = [];
      Object.keys(canaux).forEach(function (o) { try { if (canaux[o]) client.removeChannel(canaux[o]); } catch (e) { /* déjà fermé */ } delete canaux[o]; });
    }
  };
})();
