# FLORE 2027 · QG (admin.flore-festival.fr)

Pour le QG, lire et suivre CONSIGNES.md (fait foi). Dépôt GitHub `thisisit-event/flore-admin` (public, code seulement), dossier local `~/Desktop/flore-qg`.
Attention : `~/Desktop/flore-admin` est un **autre projet** (ancien Worker Cloudflare du 2 novembre, avec ses secrets dans `.dev.vars`). Ne rien y écrire.

## Repères techniques
- Site statique (HTML, CSS, JavaScript), sans compilation. GitHub Pages sur la branche `main`, domaine `admin.flore-festival.fr` (fichier `CNAME`). `robots.txt` interdit l'indexation.
- Base : le projet Supabase `flore-exposants` (ref `pgynroiarvigymgteoch`), partagé avec exposants.flore-festival.fr. **Les migrations restent dans le dépôt `flore-exposants`** (`supabase/migrations/`), avec ses tests (`tests/base.mjs`, PGlite). Ce dépôt-ci ne contient que le site.
- `index.html` : la coque (barre latérale, menu, zone `#vue`). `assets/qg.js` : connexion par code à 6 chiffres, lecture des droits (`est_admin_complet()` et `mes_acces()`), menu, routeur `#/<onglet>/<suite>`, page « En construction ».
- Un onglet = un module `window.QG_<NOM>` qui expose `ouvrir(reste, ctx)`, et au besoin `quitter()`, `reinitialiser()`, `sousMenu: true` (sous-menu écrit dans `#sous-onglets`). `ctx` = `{ email, admin, ecriture }` donné par `QG.contexte(rubrique)`.
- `assets/exposants.js` : l'onglet Exposants, repris de `flore-exposants/assets/admin.js` (même tableau de bord), plus le dossier v2 (statut, avancement, informations manquantes, « Valider le dossier », « Demander des corrections » par `relances.message`, interrupteur « Fiche sur le site FLORE ») et la vue Messages (table `demandes` : réponse visible dans l'espace de l'exposant, aucun e-mail). Les boutons suivent les droits ; la base décide. L'ancien `exposants.flore-festival.fr/admin` reste en service pour l'instant.
- `assets/bilan-dossier.js` : **copie** du calcul de l'espace exposant (`bilan()`, `hygieneRequise()`, `FORMULAIRE_DEFAUT`… de `flore-exposants/assets/app.js`). Si l'espace exposant change son calcul, recopier ici, sinon le Dashboard n'affiche plus le même pourcentage que l'exposant.
- Pastilles de la barre latérale : `QG.pastille(onglet, nombre, titre)` (assets/qg.js) ; un module peut exposer `demarrer()`, appelé à la connexion pour veiller en arrière-plan (Exposants : messages non traités, relus toutes les 60 s, temps réel si la table `demandes` est publiée).
- `assets/acces.js` : l'onglet Accès (admin complet seulement) : membres, grille lecture/écriture par rubrique, cibles des activations, désactivation, historique (table `journal`). Enregistrement de la grille d'un coup par `acces_definir(email, liste)`.
- `assets/association.js` (+ `association.css`) : l'onglet Association (tables `association_infos`, `association_demarches`, `association_docs`, bucket privé `association`, migration `qg_association` de flore-exposants). `assets/documents.js` (`window.FLORE_DOCS`) : lister, aperçu par URL signée, envoi, modification, suppression des documents officiels ; un document lié à un partenaire (`partenaire_id`) se range sous `partenaires/<id>/` et suit aussi les droits de ce partenaire, réutilisable dans la fiche partenaire.
- `apercu/index.html` : la vue exposant, qui charge le code **en ligne** de exposants.flore-festival.fr (`app.js`, `api.js`, `style.css`…) et partage la session du QG (clés `flore-admin-session`). Si l'espace exposant change de fichiers, vérifier cette page.
- Copiés de `flore-exposants` (à resynchroniser à la main si besoin) : `assets/admin.css`, `config.js`, `fichiers.js`, `markdown.js`, polices, logos, `.githooks/pre-commit`, `scripts/verifier-secrets.sh`.
- Droits : `peut(rubrique, niveau, cible)` et `mes_acces()` (relais SECURITY INVOKER vers le schéma interne `droits`). Rubriques : tableau, exposants, plan, partenaires, activations, artistes, artistes_contrats, technique, equipes, invitations, compta, association. « acces » n'est pas une rubrique : admin complet seulement (table `admins`, rôle `admin`).

## Règles
- Toujours en français, aucun emoji, aucun tiret long ou moyen dans les textes affichés. Montants en HT.
- Aucune donnée réelle dans ce dépôt public : ni exposant, ni contrat, ni montant, ni fichier, ni clé secrète, ni mot de passe, ni nom de partenaire pas encore annoncé (même dans un exemple ou un test). Seule la clé publique Supabase est dans `assets/config.js`. Activer le hook : `git config core.hooksPath .githooks`.
- La sécurité est dans la base (RLS et fonctions), jamais seulement dans l'écran : chaque nouvel onglet arrive avec sa migration (dans `flore-exposants`), ses règles `peut('rubrique', ...)` et ses tests. Montants et contrats dans des tables séparées.
- Ajouter une personne n'envoie aucun e-mail. Aucun envoi aux exposants sans le feu vert de Morgan.
- Avant de livrer : tester l'interface avec Playwright (profils admin, lecture seule, sans accès, téléphone), changer le `?v=` des fichiers modifiés dans `index.html`, puis vérifier le site en ligne.
- Comptes et fiches de test : adresses `contact+…@flore-festival.fr` ou fictives en `@exemple.invalid`, supprimés à la fin et listés à Morgan.
