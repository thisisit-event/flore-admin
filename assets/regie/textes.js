// FLORE QG · Régie du jour J · Les mots : gestes conseillés, qui appeler, phrases au public, raisons des seuils
// Tout vient du classeur du jour J (fiches de poste et 12 imprévus). Des fonctions, jamais des noms : le dépôt est public.
(function () {
  'use strict';
  // geste : la première chose à faire. qui + equipe : à qui parler au talkie, sur le canal écrit dans la fiche de cette équipe. decide : seulement si ce n'est pas la régie. dire : la phrase au public.
  var FICHES = {
    absent: { titre: 'Bénévole absent', geste: 'Appelle la personne. Sans réponse, envoie un volant, puis un réserviste.', qui: 'Équipe bénévoles', equipe: 'benevoles' },
    file: { titre: 'File trop longue', geste: 'Deux files : billets prêts d\'un côté, questions de l\'autre. Le contrôle des sacs reste.', qui: 'Entrée', equipe: 'accueil', dire: 'Préparez votre billet et ouvrez votre sac. Le Jardin et les concerts vous attendent.' },
    malaise: { titre: 'Malaise', geste: 'Envoie le poste de secours : le hall, le repère, ce qu\'on voit. Pas de réponse tout de suite : 15 ou 112.', qui: 'Poste de secours', equipe: 'regie', decide: 'Les secours seuls', dire: 'Laissez passer les secours, s\'il vous plaît. Merci de ne pas filmer.' },
    enfant: { titre: 'Enfant perdu', geste: 'Prénom, âge, vêtements au talkie. Deux adultes à l\'Accueil FLORE, quelqu\'un regarde la sortie. Pas retrouvé au premier tour : 17.', qui: 'Accueil et sécurité', equipe: 'accueil', dire: 'Le parent de [prénom] est attendu à l\'Accueil FLORE.' },
    produit: { titre: 'Produit douteux', geste: 'On ne le sert plus. Mis de côté avec son étiquette, puis on appelle le contrôle.', qui: 'Sécurité alimentaire', equipe: 'hygiene', decide: 'La sécurité alimentaire', dire: 'Ce produit n\'est pas disponible pour le moment.' },
    panne: { titre: 'Panne', geste: 'Personne ne touche aux coffrets. On appelle le technicien d\'Ainterexpo, les frigos restent fermés.', qui: 'Technique', equipe: 'logistique', dire: 'L\'équipe technique est dessus. Restez où vous êtes, merci.' },
    artiste: { titre: 'Artiste en retard', geste: 'Demande une heure réaliste. Moins de 15 minutes : on attend en musique. Plus : on échange deux passages.', qui: 'Scène', equipe: 'scene', dire: 'Le concert commence dans quelques minutes. D\'ici là, profitez du Jardin des Saveurs.' },
    exposant: { titre: 'Exposant pas arrivé', geste: 'Appelle l\'exposant, demande son heure d\'arrivée. On garde son emplacement libre.', qui: 'Exposants', equipe: 'exposants' },
    hall: { titre: 'Hall qui se remplit', geste: 'Compte toutes les 10 minutes et invite le public vers l\'autre hall.', qui: 'Accueil et sécurité', equipe: 'accueil' },
    hall_plein: { titre: 'Hall presque plein', geste: 'Ferme l\'accès du hall, envoie le public vers l\'autre. On rouvre quand ça redescend.', qui: 'Sécurité', equipe: 'regie', decide: 'Le chargé de sécurité', dire: 'Le hall est complet pour le moment. L\'autre hall vous accueille.' },
    releve: { titre: 'Entrées à relever', geste: 'Demande le relevé à l\'Entrée, puis note le nombre de billets entrés.', qui: 'Entrée', equipe: 'accueil' },
    autre: { titre: 'Autre', geste: 'Fais préciser : quoi, où, combien de personnes.', qui: 'Direction et régie', equipe: 'regie' }
  };
  // Ce qu'on note en deux gestes : le type, puis le lieu (les lieux probables d'abord)
  var NOTER = [
    { type: 'malaise', nom: 'Malaise', lieux: ['repas', 'gradins', 'jardin', 'entree', 'boutique', 'bar_a', 'bar_b', 'guinguette', 'causeries', 'cocon', 'toilettes', 'loges'] },
    { type: 'enfant', nom: 'Enfant perdu', lieux: ['accueil', 'enfants', 'jardin', 'repas', 'gradins', 'boutique', 'guinguette', 'toilettes', 'entree', 'causeries'] },
    { type: 'produit', nom: 'Produit douteux', lieux: ['jardin', 'boutique', 'partenaires', 'bar_a', 'bar_b', 'equipe'] },
    { type: 'file', nom: 'File', lieux: ['toilettes', 'jardin', 'bar_a', 'bar_b', 'boutique'] },
    { type: 'panne', nom: 'Panne', lieux: ['scene', 'jardin', 'bar_a', 'boutique', 'bar_b', 'entree', 'causeries', 'regie', 'loges', 'cocon'] },
    { type: 'absent', nom: 'Bénévole absent', lieux: [] },
    { type: 'autre', nom: 'Autre', lieux: ['entree', 'jardin', 'repas', 'gradins', 'boutique', 'guinguette', 'bar_a', 'bar_b', 'causeries', 'cocon', 'enfants', 'toilettes', 'loges', 'dehors'] }
  ];
  var URGENCES = [['15', 'Urgence médicale'], ['18', 'Pompiers'], ['17', 'Police'], ['112', 'Partout en Europe'], ['114', 'Par SMS']];
  // Les seuils en phrases : [clé, avant, unité, après, raison]. Les champs du tiroir « Seuils » sont lus ici.
  var SEUILS = [
    { titre: 'Postes', lignes: [
      ['poste_avant', 'Jaune', 'minutes avant le début si quelqu\'un manque', 'Le temps d\'appeler et d\'envoyer un volant à pied.'],
      ['poste_cle_avant', 'Poste clé : jaune', 'minutes avant', 'Le scan ou un référent vide bloque tout le reste.']], suite: 'À l\'heure du début, rouge.' },
    { titre: 'File à l\'entrée', lignes: [
      ['file_jaune', 'Jaune dès', 'minutes d\'attente', 'La consigne écrite sur la fiche du portail.'],
      ['file_rouge', 'Rouge dès', 'minutes', 'Au-delà, la file déborde du parvis et l\'humeur change.']] },
    { titre: 'Scène', lignes: [
      ['scene_jaune', 'Jaune dès', 'minutes de retard', 'Un changement de plateau absorbe moins de 10 minutes.'],
      ['scene_rouge', 'Rouge dès', 'minutes', 'Il faut choisir : attendre en musique ou échanger deux passages.']] },
    { titre: 'Public', lignes: [
      ['public_jaune', 'Jaune dès', '% de la limite d\'un hall', 'Le temps d\'orienter le public avant de fermer.'],
      ['public_rouge', 'Rouge dès', '%', 'Fermer un accès et prévenir prend quelques minutes.']] },
    { titre: 'Entrées Weezevent', lignes: [
      ['releve_jaune', 'À la main : jaune après', 'minutes sans relevé', 'On relève tous les quarts d\'heure.'], ['releve_rouge', 'Rouge après', 'minutes', 'Deux relevés manqués : le nombre de présents ne veut plus rien dire.'],
      ['releve_auto_jaune', 'Automatique : jaune après', 'minutes', 'La lecture passe chaque minute.'], ['releve_auto_rouge', 'Rouge après', 'minutes', 'Le compteur à la main prend le relais.']] },
    { titre: 'Exposants', lignes: [
      ['exposants_jaune', 'Jaune à', 'heure', 'Une demi-heure avant le contrôle des stands.'],
      ['exposants_rouge', 'Rouge à', 'heure', 'Le contrôle passe à 9 h, stand monté.']] },
    { titre: 'Incidents', lignes: [
      ['incident_prise', 'Rouge après', 'minutes sans personne', 'Un appel au talkie et une réponse prennent moins de 3 minutes.']], suite: 'Malaise et enfant perdu : rouge tout de suite.' }
  ];
  window.FLORE_REGIE_TEXTES = { FICHES: FICHES, NOTER: NOTER, URGENCES: URGENCES, SEUILS: SEUILS };
})();
