# FLORE 2027 · Consignes VS Code · Socle admin.flore-festival.fr

Objectif : créer le QG de FLORE sur admin.flore-festival.fr. Une seule base Supabase (projet flore-exposants, ref pgynroiarvigymgteoch), un site d'administration avec des onglets, et un onglet Accès où Morgan choisit ce que chaque personne voit. Cette étape construit seulement le socle : connexion, menu, onglet Accès, onglet Exposants. Les autres onglets viendront un par un.

## Règles (à respecter tout le temps)
- Aucune donnée réelle dans le dépôt GitHub : ni exposant, ni contrat, ni montant, ni fichier, ni clé secrète, ni mot de passe. Seule la clé publique Supabase est dans le code (sb_publishable_HxZijXufjlaCgU2rhNXedw_ECRLb2RI), URL https://pgynroiarvigymgteoch.supabase.co.
- Toute modification de structure passe par une migration. Les migrations restent dans le dépôt flore-exposants (supabase/migrations), pour garder une seule histoire de migrations pour la base. Le dépôt flore-admin ne contient que le site. Pas de modification à la main dans le tableau de bord Supabase.
- La sécurité est faite par la base (RLS et fonctions), jamais seulement par l'écran : un menu caché ne protège rien.
- Personne n'a accès à rien tant que Morgan ne l'a pas ajouté dans l'onglet Accès. Ajouter quelqu'un n'envoie aucun e-mail automatique.
- Ne pas casser exposants.flore-festival.fr ni son /admin actuel : ils doivent continuer à marcher pendant toute la construction.
- Aucun tiret long ou moyen dans les textes affichés. Montants en HT.
- Tout compte ou fiche de test est supprimé à la fin, et tu me dis lesquels tu as créés.

## 1. Le site
- Nouveau dépôt GitHub : thisisit-event/flore-admin (public : il ne contient que du code). GitHub Pages sur la branche principale, domaine personnalisé admin.flore-festival.fr (fichier CNAME), HTTPS forcé dès que GitHub le propose.
- Même pile et même style que exposants.flore-festival.fr (logo FLORE, couleurs, polices), version bureau d'abord, lisible sur téléphone.
- Dans Supabase, Authentication, URL Configuration : ajouter https://admin.flore-festival.fr aux Redirect URLs (par migration ou config si possible, sinon dis à Morgan exactement où cliquer).

## 2. La connexion
- Connexion par code e-mail à 6 chiffres (même système que l'espace exposant, même modèle d'e-mail).
- Après connexion, le site appelle la base pour savoir ce que la personne peut voir, et n'affiche que ces onglets. Une personne sans aucun accès voit seulement : « Votre compte n'a pas encore d'accès. Écrivez à contact@flore-festival.fr. »
- Bouton de déconnexion visible.

## 3. La base : migration « qg_acces »
Tables :
- membres : email (clé, en minuscules), nom, fonction (texte libre, ex. « Event manager activation Schär », « Directeur technique »), actif (booléen, vrai par défaut), cree_le, maj_le.
- acces : id, email (référence membres), rubrique (texte, liste fermée ci-dessous), cible (texte, vide = toute la rubrique ; sinon l'identifiant d'un élément précis, ex. l'activation « schar »), niveau (« lecture » ou « ecriture »), cree_le. Unicité sur (email, rubrique, cible).
- Liste fermée des rubriques : tableau, exposants, plan, partenaires, activations, artistes, artistes_contrats, technique, equipes, invitations, compta, association. (« acces » n'est pas une rubrique : seul l'admin y touche.)

Fonctions (SECURITY DEFINER, search_path vide, comme les fonctions existantes) :
- peut(p_rubrique text, p_niveau text default 'lecture', p_cible text default null) : vrai si la personne connectée est admin complet (public.est_admin_complet()), ou si elle est membre actif et a une ligne acces pour cette rubrique, au niveau demandé (écriture inclut lecture), sur toute la rubrique (cible vide) ou sur cette cible.
- mes_acces() : renvoie la liste des rubriques et cibles de la personne connectée (pour construire le menu). Admin complet : toutes les rubriques.
- est_admin() existe déjà et sert aux règles des exposants. Le redéfinir ainsi : admin complet, ou membre actif avec un accès à la rubrique exposants. Migrer les comptes « comite » de la table admins vers membres + acces (rubrique exposants, lecture), puis vérifier que l'espace exposant et son /admin fonctionnent exactement comme avant.
- hook_avant_creation_compte : autoriser aussi les membres actifs (en plus des admins et des exposants à accès ouvert).

Règles RLS :
- membres et acces : lecture et écriture réservées à l'admin complet. Chaque personne peut lire seulement ses propres lignes (via mes_acces()).
- Chaque modification de membres ou acces est inscrite dans la table journal (qui, quoi, quand).
- Les futures tables de chaque onglet utiliseront peut('rubrique', ...) dans leurs règles. Les montants et contrats seront dans des tables séparées (ex. artistes_contrats) pour qu'on puisse les cacher à une personne qui voit le reste.

## 4. Les écrans
Menu (seuls les onglets autorisés apparaissent) : Tableau de bord · Exposants · Plan · Partenaires · Activations · Artistes · Technique · Équipes · Invitations · Compta · Association · Accès (admin seul).
- Exposants : reprendre le tableau d'administration actuel de exposants.flore-festival.fr/admin, à l'identique, dans cet onglet. L'ancien /admin reste en place pour l'instant.
- Accès (admin complet seulement) :
  - liste des membres : nom, e-mail, fonction, actif, résumé de leurs accès ;
  - « Ajouter une personne » : e-mail, nom, fonction ;
  - pour chaque personne, une grille de cases : une ligne par rubrique, colonnes Lecture et Écriture ; pour Activations, choisir une ou plusieurs cibles (pour l'instant champ texte, la liste viendra avec l'onglet Activations) ;
  - bouton Désactiver (coupe tous les accès sans effacer l'historique) ;
  - rappel en haut de page : « Ajouter une personne n'envoie rien. Elle se connecte elle-même avec son e-mail. »
- Les autres onglets : page « En construction », visible seulement par l'admin.

## 5. Vérifications avant de rendre la main
1. Morgan (contact@flore-festival.fr, admin) voit tous les onglets et l'onglet Accès.
2. Un compte de test sans accès ne voit rien et ne peut rien lire en appelant directement l'API (tester avec la clé publique : aucune ligne de membres, acces, exposants).
3. Un compte de test avec seulement exposants en lecture voit l'onglet Exposants et rien d'autre, ne peut rien modifier, et ne voit pas l'onglet Accès.
4. exposants.flore-festival.fr et son /admin marchent comme avant ; aucun accès exposant n'a été ouvert.
5. Conseillers de sécurité Supabase : aucune nouvelle alerte.
6. Comptes et lignes de test supprimés.
Ensuite, donne à Morgan : l'adresse, la liste des migrations appliquées, et ce qu'il doit faire lui-même (s'il y a un clic à faire dans Supabase ou GitHub).
