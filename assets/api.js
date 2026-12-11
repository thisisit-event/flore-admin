// FLORE 2027 · QG · Accès aux données (Supabase)
// Reprend assets/api.js de flore-exposants, avec une seule session : celle de l'équipe.
// Les clés de stockage sont celles de l'administration (« admin ») : la page apercu/ (vue exposant),
// qui charge le code en ligne de exposants.flore-festival.fr, retrouve ainsi la même session.
(function () {
  'use strict';
  var C = window.FLORE_CONFIG;

  function erreurReseau(e) {
    if (e && /fetch|network|load failed/i.test(e.message || '')) {
      return new Error('Connexion impossible. Vérifiez votre réseau et réessayez.');
    }
    return e;
  }

  var SCOPE = 'admin';
  var CLE_RESTER = 'flore-rester-' + SCOPE, CLE_DEPUIS = 'flore-connecte-le-' + SCOPE;
  var TRENTE_JOURS = 30 * 864e5;
  // Durée sans visite avant de redemander un code : 30 jours, un an pour un compte qui n'a que l'espace comptable
  // (posée par qg.js une fois les accès connus). Le délai repart à chaque visite.
  var CLE_DUREE = 'flore-duree-' + SCOPE;
  function duree() { var d = Number(lireLocal(CLE_DUREE) || 0); return d > 0 ? Math.min(d, 365 * 864e5) : TRENTE_JOURS; }
  // Se déconnecter ne ferme que la session de cet appareil (scope « local »). Par défaut, supabase-js
  // ferme TOUTES les sessions de l'adresse (« global ») : une déconnexion sur le téléphone, sur
  // exposants.flore-festival.fr ou dans une copie de test supprimait la session des autres appareils,
  // et le Dashboard redemandait un code malgré « Rester connecté 30 jours ».
  function fermerCetteSession() { return client.auth.signOut({ scope: 'local' }); }
  function lireLocal(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function ecrireLocal(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* stockage indisponible */ } }
  // « Rester connecté 30 jours » : session gardée sur l'appareil ; sinon, effacée à la fermeture du navigateur
  var stockage = {
    getItem: function (k) { try { return localStorage.getItem(k) || sessionStorage.getItem(k); } catch (e) { return null; } },
    setItem: function (k, v) {
      try {
        if (lireLocal(CLE_RESTER) === '0') { sessionStorage.setItem(k, v); localStorage.removeItem(k); }
        else { localStorage.setItem(k, v); sessionStorage.removeItem(k); }
      } catch (e) { /* stockage indisponible */ }
    },
    removeItem: function (k) { try { localStorage.removeItem(k); sessionStorage.removeItem(k); } catch (e) { /* rien */ } }
  };

  if (!(C && C.supabaseUrl && C.supabaseAnonKey && window.supabase)) { window.FLORE_API = null; return; }

  var client = window.supabase.createClient(C.supabaseUrl, C.supabaseAnonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storage: stockage, storageKey: 'flore-' + SCOPE + '-session' }
  });

  async function rpc(nom, params) {
    try {
      var r = await client.rpc(nom, params || {});
      if (r.error) throw r.error;
      return r.data;
    } catch (e) { throw erreurReseau(e); }
  }

  window.FLORE_API = {
    demo: false,
    client: client,
    session: async function () {
      var s = (await client.auth.getSession()).data.session;
      if (s) {
        var depuis = Number(lireLocal(CLE_DEPUIS) || 0);
        if (!depuis) ecrireLocal(CLE_DEPUIS, String(Date.now()));
        else if (Date.now() - depuis > duree()) { await fermerCetteSession(); ecrireLocal(CLE_DEPUIS, null); return null; }
        else ecrireLocal(CLE_DEPUIS, String(Date.now()));
      }
      return s;
    },
    surChangement: function (fn) { client.auth.onAuthStateChange(function (evt, s) { fn(evt, s); }); },
    envoyerCode: async function (email) {
      // emailRedirectTo : sans effet sur le code ; il permet au modèle d'e-mail de savoir d'où vient la demande
      // (à condition que l'adresse figure dans les Redirect URLs de Supabase).
      var r = await client.auth.signInWithOtp({ email: email, options: { shouldCreateUser: true, emailRedirectTo: location.origin } });
      if (r.error) throw r.error;
    },
    verifierCode: async function (email, code, rester) {
      ecrireLocal(CLE_RESTER, rester === false ? '0' : '1');
      var r = await client.auth.verifyOtp({ email: email, token: code, type: 'email' });
      if (r.error) throw r.error;
      ecrireLocal(CLE_DEPUIS, String(Date.now()));
      return r.data.session;
    },
    deconnexion: async function () { await fermerCetteSession(); ecrireLocal(CLE_DEPUIS, null); ecrireLocal(CLE_DUREE, null); },
    dureeSession: function (jours) { ecrireLocal(CLE_DUREE, String(Math.max(1, Math.min(365, Number(jours) || 30)) * 864e5)); },
    rpc: rpc,

    // Ce que la personne connectée peut voir (la sécurité reste faite par la base)
    estAdminComplet: function () { return rpc('est_admin_complet'); },
    mesAcces: function () { return rpc('mes_acces'); },

    // Onglet Exposants
    lireApercu: function (id) { return rpc('admin_espace_lire', { p_exposant_id: id }); },
    envoyerFichier: async function (chemin, blob, type, progression) {
      var s = (await client.auth.getSession()).data.session;
      if (!s) throw new Error('Votre session a expiré. Reconnectez-vous.');
      return new Promise(function (ok, ko) {
        var xhr = new XMLHttpRequest();
        xhr.open('POST', C.supabaseUrl + '/storage/v1/object/' + C.bucket + '/' + chemin);
        xhr.setRequestHeader('Authorization', 'Bearer ' + s.access_token);
        xhr.setRequestHeader('apikey', C.supabaseAnonKey);
        xhr.setRequestHeader('Content-Type', type);
        xhr.setRequestHeader('x-upsert', 'false');
        xhr.upload.onprogress = function (e) { if (e.lengthComputable && progression) progression(e.loaded / e.total); };
        xhr.onload = function () {
          if (xhr.status >= 200 && xhr.status < 300) return ok();
          var msg = 'L\'envoi a échoué. Réessayez.';
          if (xhr.status === 413 || /size|large/i.test(xhr.responseText)) msg = 'Ce fichier dépasse 10 Mo. Envoyez une version plus légère ou une photo de chaque page.';
          else if (/mime|type/i.test(xhr.responseText)) msg = 'Format non accepté. Envoyez un PDF ou une photo (JPG, PNG ou HEIC).';
          else if (xhr.status === 403 || xhr.status === 400) msg = 'Envoi refusé.';
          ko(new Error(msg));
        };
        xhr.onerror = function () { ko(new Error('Connexion interrompue. Vérifiez votre réseau et réessayez.')); };
        xhr.send(blob);
      });
    },
    urlSignee: async function (chemin) {
      var r = await client.storage.from(C.bucket).createSignedUrl(chemin, 300);
      if (r.error) throw r.error;
      return r.data.signedUrl;
    },
    supprimerFichier: async function (chemin) {
      var r = await client.storage.from(C.bucket).remove([chemin]);
      if (r.error) throw r.error;
    }
  };
})();
