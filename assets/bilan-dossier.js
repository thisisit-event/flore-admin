// FLORE 2027 · Dashboard · Bilan d'un dossier exposant (pourcentage, informations manquantes, place, dates)
// COPIE FIDÈLE de flore-exposants/assets/app.js (branche agent-se, « dossier sans envoi », 10/12/2026) : DOCS, FORMULAIRE_DEFAUT,
// formulaire(), condition(), questions(), repondu(), PAGES, ETAPES, SECTION_RELANCE, PLACE, placeDe(), lesDates(), hygieneRequise(), bilan(), texteCgv().
// Plus d'envoi ni de validation du dossier (décision du 10/12/2026) : la place est confirmée par le paiement de l'emplacement,
// et trois dates réglables dans parametres (paiement, options figées, fiche figée).
// Seuls changements : « f || etat.fiche » devient « f » ; chaque information manquante porte sa clé (champ) pour les questions par champ (ici la fiche est toujours passée en paramètre) ; lesDates() prend le jour en option.
// Si l'espace exposant change son calcul, recopier ces fonctions ici : le Dashboard doit afficher le même
// pourcentage que l'exposant. À terme, l'espace exposant pourrait charger ce fichier (un seul calcul).
// f = { exposant, documents, produits, parametres: { formulaire, cgv_url }, contenus } : la forme de prive.fiche_json().
window.FLORE_BILAN = (function () {
  'use strict';

  var CUISINE = ['jardin', 'foodtruck'];
  var DOCS = {
    assurance: { titre: 'Assurance responsabilité civile', court: 'votre assurance', aide: 'Attestation de responsabilité civile professionnelle, valable le samedi 17 avril 2027.' },
    kbis: { titre: 'Justificatif d\'existence (Kbis)', court: 'votre justificatif d\'existence', aide: 'Extrait Kbis de moins de 6 mois.' },
    hygiene: { titre: 'Attestation d\'hygiène', court: 'votre attestation d\'hygiène', aide: 'Attestation de formation à l\'hygiène alimentaire, pour la cuisine sur place.' },
    certification: { titre: 'Analyse ou certification', court: 'votre certification', aide: 'Atelier qui travaille aussi du blé : une analyse (20 mg/kg au plus) ou une certification. Atelier entièrement sans gluten : une attestation sur l\'honneur, ou votre licence AFDIAG.' },
    autre: { titre: 'Autre document', court: 'le document', aide: 'Tout autre document utile.' },
    logo: { titre: 'Logo', court: 'votre logo' },
    photo: { titre: 'Photos', court: 'vos photos' },
    etiquette: { titre: 'Photos d\'étiquettes', court: 'vos étiquettes' },
    presentoir: { titre: 'Photo de présentoir', court: 'votre présentoir' }
  };

  var OUI_NON = [[true, 'Oui'], [false, 'Non']];
  var FORMULAIRE_DEFAUT = [
    { id: 'electricite_besoin', section: 'stand', bloc: 'electricite', type: 'choix', obligatoire: true, libelle: 'Avez-vous besoin d\'électricité ?',
      options: [['non', 'Non, je n\'ai pas d\'appareil électrique'], ['oui', 'Oui, j\'ai des appareils électriques']] },
    { id: 'appareils', section: 'stand', bloc: 'electricite', type: 'appareils', obligatoire: true, si: { champ: 'electricite_besoin', egal: 'oui' },
      libelle: 'Vos appareils, une ligne par type',
      aide: 'Relevez la puissance sur la plaque de chaque appareil, en W (1 kW = 1 000 W). Sans plaque, repères : LED 10 W, caisse 30 W, frigo 150 W, vitrine froide 300 W, cafetière 1 000 W, induction 2 000 W, plancha 2 500 W, friteuse 3 000 W.' },
    { id: 'puissance_simultanee', section: 'stand', bloc: 'electricite', type: 'nombre', unite: 'W', si: { champ: 'electricite_besoin', egal: 'oui' },
      libelle: 'Puissance maximale utilisée en même temps (W)',
      aide: 'Exemple : plancha 2 500 W et frigo 150 W allumés ensemble = 2 650 W. Vous ne savez pas ? Laissez vide, nous vous appelons pour le caler ensemble.' },
    { id: 'cuisson', section: 'stand', bloc: 'electricite', type: 'choix', si: { champ: 'electricite_besoin', egal: 'oui' }, libelle: 'Cuisson ou chauffe',
      options: [['journee', 'Toute la journée'], ['midi_soir', 'Surtout midi et soir'], ['ponctuel', 'Ponctuellement'], ['aucune', 'Pas de cuisson']] },
    { id: 'souhaits', section: 'stand', bloc: 'souhaits', type: 'texte_long', libelle: 'Voisinage souhaité ou à éviter, besoins particuliers',
      aide: 'Sans garantie : nous faisons au mieux.' },

    { id: 'categories', section: 'produits', bloc: 'vente', type: 'cases', obligatoire: true, libelle: 'Votre catégorie',
      options: [['sucre', 'Alimentaire sucré'], ['sale', 'Alimentaire salé'], ['restauration', 'Restauration'], ['epicerie', 'Épicerie, produits emballés'],
        ['cosmetique', 'Cosmétique, bien-être'], ['createur', 'Créateur, artisanat'], ['association', 'Association, information']] },
    { id: 'afdiag', section: 'produits', bloc: 'vente', type: 'choix', obligatoire: true, libelle: 'Êtes-vous certifié AFDIAG ?',
      options: [['oui', 'Oui'], ['en_cours', 'En cours'], ['non', 'Non']] },
    { id: 'degustation', section: 'produits', bloc: 'vente', type: 'oui_non', obligatoire: true, libelle: 'Proposez-vous une dégustation sur votre stand ?',
      aide: 'En Boutique, la dégustation se fait avec la procédure du dossier exposant.' },
    { id: 'paiement', section: 'produits', bloc: 'vente', type: 'cases', obligatoire: true, libelle: 'Paiements acceptés sur votre stand',
      options: [['especes', 'Espèces'], ['carte', 'Carte bancaire'], ['tickets', 'Tickets restaurant']] },
    { id: 'portions_benevoles', section: 'produits', bloc: 'vente', type: 'nombre', libelle: 'Portions que vous pouvez offrir aux bénévoles',
      aide: 'Facultatif. Dans l\'esprit solidaire de FLORE, quelques portions pour les bénévoles qui font vivre le festival.' },

    { id: 'ft_longueur', section: 'logistique', bloc: 'foodtruck', type: 'nombre', unite: 'm', obligatoire: true, si: { espace: ['foodtruck'] }, libelle: 'Longueur du food truck (m)' },
    { id: 'ft_hauteur', section: 'logistique', bloc: 'foodtruck', type: 'nombre', unite: 'm', obligatoire: true, si: { espace: ['foodtruck'] }, libelle: 'Hauteur (m)' },
    { id: 'ft_poids', section: 'logistique', bloc: 'foodtruck', type: 'nombre', unite: 't', si: { espace: ['foodtruck'] }, libelle: 'Poids (t)' },
    { id: 'ft_cote', section: 'logistique', bloc: 'foodtruck', type: 'choix', obligatoire: true, si: { espace: ['foodtruck'] }, libelle: 'Côté de service',
      options: [['gauche', 'Gauche'], ['droite', 'Droite']] },

    {"section": "engagements", "bloc": "cuisson", "id": "appareils_cuisson", "type": "cases", "obligatoire": true, "si": {"ou": [{"espace": ["jardin"]}, {"champ": "cuisson", "dans": ["journee", "midi_soir", "ponctuel"]}]}, "libelle": "Vos appareils de cuisson ou de chauffe", "aide": "Barbecue, feu de bois et charbon sont interdits dans les halls.", "options": [["plancha", "Plancha"], ["friteuse", "Friteuse"], ["four", "Four électrique"], ["induction", "Plaque à induction"], ["plaque_gaz", "Plaque ou réchaud au gaz"], ["crepiere", "Crêpière ou gaufrier"], ["bain_marie", "Bain-marie ou chauffe-plat"], ["autre", "Autre appareil"]]},
    {"section": "engagements", "bloc": "cuisson", "id": "gaz", "type": "oui_non", "obligatoire": true, "si": {"ou": [{"espace": ["jardin"]}, {"champ": "cuisson", "dans": ["journee", "midi_soir", "ponctuel"]}]}, "libelle": "Cuisinez-vous au gaz ?", "aide": "Vous apportez votre bouteille, celle du commerce (butane ou propane), de 13 kg au plus, avec un détendeur et un tuyau à jour. Le nombre de bouteilles par hall est limité : FLORE valide chaque demande."},
    {"section": "engagements", "bloc": "cuisson", "id": "gaz_bouteilles", "type": "choix", "obligatoire": true, "si": {"champ": "gaz", "egal": true}, "libelle": "Bouteilles de gaz sur votre stand", "aide": "Règle exacte en cours de confirmation avec le site (bouteilles de réserve, coffrage) : nous vous écrivons si elle change.", "options": [[1, "1 bouteille"], [2, "2 bouteilles"]]},
    {"section": "engagements", "bloc": "cuisson", "id": "gaz_conformite", "type": "case", "obligatoire": true, "si": {"champ": "gaz", "egal": true}, "libelle": "Mon tuyau et mon détendeur sont aux normes et pas périmés (la date est inscrite dessus). Je ferme le robinet de la bouteille à chaque pause et le soir."},
    {"section": "engagements", "bloc": "cuisson", "id": "hotte", "type": "case", "obligatoire": true, "si": {"ou": [{"espace": ["jardin"]}, {"champ": "cuisson", "dans": ["journee", "midi_soir", "ponctuel"]}]}, "libelle": "Si je fais de la plancha ou de la friture, j'ai une hotte autonome (à filtre) : aucune fumée ni graisse dans le hall."},
    {"section": "engagements", "bloc": "cuisson", "id": "extincteur", "type": "case", "obligatoire": true, "si": {"ou": [{"espace": ["jardin"]}, {"champ": "cuisson", "dans": ["journee", "midi_soir", "ponctuel"]}]}, "libelle": "J'apporte mon propre extincteur, vérifié et à portée de main : poudre ABC 6 kg ou CO2 2 kg, et classe F si j'ai une friteuse.", "aide": "Obligatoire pour chaque stand qui cuit ou chauffe. C'est l'exposant qui l'apporte ; le chargé de sécurité du site le contrôle le matin du festival."},
    {"section": "engagements", "bloc": "cuisson", "id": "friteuse", "type": "case", "si": {"ou": [{"espace": ["jardin"]}, {"champ": "cuisson", "dans": ["journee", "midi_soir", "ponctuel"]}]}, "libelle": "Si j'utilise une friteuse : couvercle, couverture anti-feu à portée de main, bac pour les huiles usagées. Je ne la laisse jamais sans surveillance."},
    { id: 'guide_lu', section: 'engagements', bloc: 'engagements', type: 'case', obligatoire: true,
      libelle: 'J\'ai lu le dossier exposant FLORE et j\'applique sa méthode : matériel dédié, vérification de chaque étiquette, préparation au propre, traçabilité.' },
    { id: 'composition_affichee', section: 'engagements', bloc: 'engagements', type: 'case', obligatoire: true,
      libelle: 'J\'affiche clairement la composition de mes produits et je respecte les normes d\'hygiène en vigueur.' },
    { id: 'doute', section: 'engagements', bloc: 'engagements', type: 'case', obligatoire: true,
      libelle: 'Au moindre doute sur un ingrédient, une trace ou une contamination, je préviens l\'organisation avant l\'événement : dans le doute, je ne sers pas.' },
    { id: 'volet_jardin', section: 'engagements', bloc: 'engagements', type: 'case', obligatoire: true, si: { espace: ['jardin', 'foodtruck'] },
      libelle: 'Je garantis que tout ce qui est consommé sur place est entièrement sans gluten et sans lactose, sans contamination croisée.' },
    { id: 'volet_boutique', section: 'engagements', bloc: 'engagements', type: 'case', obligatoire: true, si: { espace: ['boutique'] },
      libelle: 'Mon offre s\'inscrit dans la thématique sans gluten et/ou sans lactose.' },
    { id: 'charte', section: 'engagements', bloc: 'engagements', type: 'case', obligatoire: true,
      libelle: 'J\'ai lu et j\'accepte la charte de l\'exposant du dossier exposant FLORE.' },
    { id: 'reglement_site', section: 'engagements', bloc: 'engagements', type: 'case', obligatoire: true,
      libelle: 'Je respecte le règlement intérieur et le guide de sécurité d\'Ainterexpo, l\'affichage des prix et le droit de la consommation.' },
    { id: 'classement_m1', section: 'engagements', bloc: 'engagements', type: 'case', obligatoire: true,
      libelle: 'Tout ce que j\'apporte ou construis (toiles, tissus, décors, mobilier) est classé feu M1 ou équivalent, avec PV à présenter sur demande.' },
    { id: 'rgpd', section: 'engagements', bloc: 'donnees', type: 'case', obligatoire: true,
      libelle: 'J\'accepte que mes informations soient utilisées par MG Entertainment pour l\'organisation de FLORE. J\'ai un droit d\'accès, de rectification et de suppression à contact@flore-festival.fr.' },
    { id: 'droit_image', section: 'engagements', bloc: 'donnees', type: 'case',
      libelle: 'J\'accepte d\'être photographié(e) et filmé(e) pendant le festival, et que ces images servent à la communication de FLORE.' }
  ];
  function formulaire(f) {
    var p = f.parametres || {};
    return Array.isArray(p.formulaire) && p.formulaire.length ? p.formulaire : FORMULAIRE_DEFAUT;
  }
  function reponses(f) { return (f.exposant.dossier) || {}; }
  // Une question s'affiche selon l'espace de l'exposant ou une réponse précédente
  function condition(si, e, rep) {
    if (!si) return true;
    if (si.ou) return si.ou.some(function (c) { return condition(c, e, rep); });
    if (si.et) return si.et.every(function (c) { return condition(c, e, rep); });
    if (si.espace) return si.espace.indexOf(e.espace) >= 0;
    if (si.champ) {
      var v = rep[si.champ];
      if ('egal' in si) return v === si.egal;
      if (si.dans) return si.dans.indexOf(v) >= 0;
      // Réponse à cases (liste) : au moins une des valeurs cochée
      if (si.contient) return Array.isArray(v) && si.contient.some(function (x) { return v.indexOf(x) >= 0; });
      return v !== undefined && v !== null && v !== '';
    }
    return true;
  }
  var sansAtelierLait = false;   // calculé par le bilan des produits, juste avant les questions produits
  function questions(section, bloc, e, rep, f) {
    return formulaire(f).filter(function (q) { return q.section === section && (!bloc || q.bloc === bloc) && condition(q.si, e, rep) && !(q.bloc === 'atelier' && sansAtelierLait); });
  }
  function repondu(q, v) {
    if (q.type === 'case') return v === true;
    if (q.type === 'cases') return Array.isArray(v) && v.length > 0;
    if (q.type === 'appareils') return Array.isArray(v) && v.some(function (a) { return a && a.nom && Number(a.w) > 0; });
    if (q.type === 'oui_non') return v === true || v === false;
    return v !== undefined && v !== null && String(v).trim() !== '';
  }

  var PAGES = [
    { id: 'accueil', titre: 'Accueil' },
    { id: 'coordonnees', titre: 'Mon profil', num: 1, groupe: 'dossier' },
    { id: 'stand', titre: 'Mon stand et mes options', court: 'Mon stand', num: 2, groupe: 'dossier' },
    { id: 'produits', titre: 'Mes produits', num: 3, groupe: 'dossier' },
    { id: 'communication', titre: 'Ma communication', num: 4, groupe: 'dossier' },
    { id: 'documents', titre: 'Mes documents', num: 5, groupe: 'dossier' },
    { id: 'logistique', titre: 'Ma logistique', num: 6, groupe: 'dossier' },
    { id: 'engagements', titre: 'Mes engagements', num: 7, groupe: 'dossier' },
    { id: 'ressources', titre: 'Dossier exposant', groupe: 'aide' },
    { id: 'infos', titre: 'Infos pratiques', groupe: 'aide' },
    { id: 'demandes', titre: 'Mes demandes', groupe: 'aide' }
  ];
  var ETAPES = PAGES.filter(function (p) { return p.num; });
  // Section des demandes de FLORE (table relances) pour chaque page
  var SECTION_RELANCE = { coordonnees: 'coordonnees', stand: 'stand', produits: 'produits', communication: 'communication', documents: 'documents', logistique: 'logistique', engagements: 'general' };
  // Plus d'envoi ni de validation du dossier : c'est le paiement de l'emplacement qui confirme la place
  var PLACE = {
    confirmee: { titre: 'Place confirmée', classe: 'confirmee' },
    a_confirmer: { titre: 'Place à confirmer', classe: 'a-confirmer' }
  };
  function placeDe(f) { return (f.place_confirmee || f.exposant.facture_ticket === 'payee' || f.exposant.facture_ticket === 'offert') ? PLACE.confirmee : PLACE.a_confirmer; }

  // Jour de Paris (AAAA-MM-JJ) et date en toutes lettres (« 31 mars », « 1er avril »)
  var jourParis = function (d) { return new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'Europe/Paris' }).format(d); };
  var jourLong = function (j, annee) {
    if (!j) return '';
    var d = new Date(String(j).slice(0, 10) + 'T12:00:00Z');
    return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: annee ? 'numeric' : undefined, timeZone: 'UTC' }).format(d).replace(/^1 /, '1er ');
  };
  // Les trois dates de l'édition, avec la prochaine échéance (p = parametres ; auj = AAAA-MM-JJ, par défaut aujourd'hui à Paris)
  function lesDates(p, auj) {
    auj = auj || jourParis(new Date());
    var d1 = p.date_paiement_emplacement || '2027-01-01', d2 = p.date_options_figees || '2027-03-15', d3 = p.date_fiche_figee || '2027-03-31';
    var liste = [
      { cle: 'paiement', jour: d1, titre: 'Paiement de l\'emplacement', quand: 'À partir du ' + jourLong(d1, true), passee: auj >= d1 },
      { cle: 'options', jour: d2, titre: 'Options et stand définitif', quand: jourLong(d2, true), passee: auj > d2 },
      { cle: 'fiche', jour: d3, titre: 'Dernier jour pour la fiche', quand: jourLong(d3, true), passee: auj > d3 }
    ];
    return { liste: liste, prochaine: liste.find(function (x) { return !x.passee; }) || null, auj: auj,
      optionsFigees: auj > d2, ficheFigee: auj > d3 };
  }

  // L'attestation d'hygiène dépend de ce que l'exposant propose : cuisine sur place, dégustation ou fait maison
  function hygieneRequise(f) {
    var e = f.exposant, rep = reponses(f);
    if (CUISINE.indexOf(e.espace) >= 0) return 'vous cuisinez ou servez sur place';
    if (rep.degustation === true) return 'vous proposez une dégustation';
    if ((f.produits || []).some(function (p) { return p.source === 'fait_maison'; })) return 'vous vendez des produits faits maison';
    return null;
  }

  // ================================================================== Bilan (progression)
  // Pour chaque étape : les informations obligatoires encore manquantes (sur les données enregistrées).
  function bilan(f) {
    var e = f.exposant, docs = f.documents || [], rep = reponses(f);
    sansAtelierLait = false;
    var de = function (t) { return docs.filter(function (d) { return d.type === t; }); };
    var docOk = function (t) { return de(t).some(function (d) { return d.etat !== 'a_refaire'; }); };
    var plein = function (v) { return !(v === null || v === undefined || String(v).trim() === ''); };
    var manque = {}, compte = {};
    ETAPES.forEach(function (p) { manque[p.id] = []; compte[p.id] = { total: 0, ok: 0 }; });
    // Une information obligatoire : comptée dans l'avancement, listée si elle manque
    // champ : la clé de l'information (relances.champ), pour poser une question à côté du bon champ dans l'espace
    var req = function (page, texte, ok, champ) {
      compte[page].total++;
      if (ok) compte[page].ok++; else manque[page].push({ texte: texte, page: page, champ: champ || null });
    };
    var parQuestions = function (section) {
      questions(section, null, e, rep, f).forEach(function (q) { if (q.obligatoire) req(section, q.libelle.replace(/ \(.*\)$/, ''), repondu(q, rep[q.id]), 'q:' + q.id); });
    };

    [['responsable', 'Prénom et nom du responsable'], ['telephone', 'Téléphone'], ['email', 'E-mail de contact'], ['raison_sociale', 'Raison sociale'],
     ['siret', 'SIRET'], ['adresse_facturation', 'Adresse de facturation'], ['ville', 'Code postal et ville']]
      .forEach(function (c) { req('coordonnees', c[1], c[0] === 'siret' ? /^\d{14}$/.test(String(e.siret || '').replace(/\s/g, '')) : plein(e[c[0]]), c[0]); });

    parQuestions('stand');

    var sansProduits = e.espace === 'cocon';
    if (!sansProduits) {
      var prods = f.produits || [];
      req('produits', 'Au moins un produit', prods.length > 0, 'produits');
      prods.forEach(function (p, i) {
        var nom = p.nom || 'produit ' + (i + 1);
        if (p.emballe) req('produits', 'Photo de l\'étiquette de « ' + nom + ' »', (p.etiquettes || []).length > 0, 'produit:' + (p.id || i) + ':etiquettes');
        else req('produits', 'Composition de « ' + nom + ' »', plein(p.composition), 'produit:' + (p.id || i) + ':composition');
        req('produits', 'Mention sans gluten ou sans lactose de « ' + nom + ' »', p.sans_gluten || p.sans_lactose, 'produit:' + (p.id || i) + ':mention');
        if (p.a_confirmer) req('produits', 'Confirmer « ' + nom + ' », modifié par FLORE', false, 'produit:' + (p.id || i) + ':confirmer');
      });
      // Comme l'espace exposant : la question gluten seulement pour un produit fait maison annoncé sans gluten,
      // la question lait (bloc atelier) seulement pour un produit fait maison annoncé sans lactose
      var faitMaison = prods.filter(function (p) { return p.fabrication === 'atelier' || p.fabrication === 'laboratoire'; });
      if (faitMaison.some(function (p) { return p.sans_gluten; })) req('produits', 'Gluten dans le lieu de fabrication', e.atelier_partage === true || e.atelier_partage === false, 'atelier_partage');
      sansAtelierLait = !faitMaison.some(function (p) { return p.sans_lactose; });
      parQuestions('produits');
      req('produits', 'Déclaration sur l\'honneur', !!e.declaration_honneur, 'declaration_honneur');
    }

    req('communication', 'Nom affiché', plein(e.nom_affiche), 'nom_affiche');
    req('communication', 'Texte de présentation', plein(e.texte_long) || plein(e.texte_court), 'texte_long');
    req('communication', 'Logo', docOk('logo'), 'doc:logo');
    req('communication', 'Au moins une photo', docOk('photo'), 'doc:photo');
    req('communication', 'Autorisation d\'utiliser vos visuels', !!e.autorisation_visuels, 'autorisation_visuels');

    ['assurance', 'kbis'].concat(hygieneRequise(f) ? ['hygiene'] : []).forEach(function (t) {
      req('documents', (de(t).length && !docOk(t) ? 'Renvoyer : ' : '') + DOCS[t].titre, docOk(t), 'doc:' + t);
    });

    req('logistique', 'Deux personnes sur le stand', (e.equipe || []).filter(function (p) { return p.prenom && p.nom; }).length >= 2, 'equipe');
    req('logistique', 'Immatriculation du véhicule', (e.vehicules || []).some(function (v) { return v.plaque; }), 'vehicules');
    req('logistique', 'Créneau de montage', !!e.arrivee, 'arrivee');
    req('logistique', 'Téléphone du jour J', plein(e.tel_jour_j), 'tel_jour_j');
    parQuestions('logistique');

    parQuestions('engagements');
    if (f.parametres.cgv_url || texteCgv(f)) req('engagements', 'Conditions générales de vente', !!e.cgv_acceptees, 'cgv_acceptees');

    var total = 0, ok = 0, reste = [], pages = {};
    var etapes = ETAPES.map(function (p) {
      var sans = p.id === 'produits' && sansProduits;
      var c = compte[p.id];
      if (!sans) { total += c.total; ok += c.ok; }
      pages[p.id] = sans ? undefined : manque[p.id].length === 0;
      if (!sans) manque[p.id].forEach(function (x) { reste.push(x); });
      return { id: p.id, num: p.num, titre: p.court || p.titre, page: p.id, fait: !sans && manque[p.id].length === 0, manque: sans ? [] : manque[p.id], sans: sans, total: c.total, ok: c.ok };
    });
    return {
      etapes: etapes, pages: pages, reste: reste, complet: reste.length === 0, nbManque: reste.length,
      pourcent: total ? Math.round(100 * ok / total) : 0,
      etapesFaites: etapes.filter(function (x) { return x.fait; }).length, etapesTotal: etapes.filter(function (x) { return !x.sans; }).length
    };
  }


  // Texte publié des CGV (table contenus), s'il existe
  function texteCgv(f) { return (f.contenus || []).find(function (c) { return c.cle === 'cgv'; }); }

  return { bilan: bilan, hygieneRequise: hygieneRequise, formulaire: formulaire, PLACE: PLACE, placeDe: placeDe, lesDates: lesDates, jourLong: jourLong, jourParis: jourParis,
    PAGES: PAGES, ETAPES: ETAPES, SECTION_RELANCE: SECTION_RELANCE };
})();
