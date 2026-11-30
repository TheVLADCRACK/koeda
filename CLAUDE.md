# CLAUDE.md

Ce fichier guide Claude Code (claude.ai/code) dans ce dépôt. Il est mis à jour à chaque nouvelle consigne du porteur, sans supprimer les règles existantes.

# KOEDA : RÉFÉRENCE DU PROJET

SaaS de gestion pour entreprises de livraison en Afrique : commandes (collage WhatsApp), pipeline, app livreur temps réel, caisse, relevés et reversements, stock des partenaires, abonnements KPay, console d'administration.

**Langue : toujours répondre en français.** Code, commentaires, messages de commit et documentation en français (identifiants de code en anglais).

## Documentation de référence (à respecter, dans cet ordre de priorité)

| Fichier | Contenu |
|---|---|
| `docs/CAHIER DES CHARGES KOEDA.md` | Spécification complète. **Fait foi en cas de conflit.** |
| `docs/PROJECT.md` | Produit : cible, surfaces, acteurs, parcours, formules, vocabulaire imposé |
| `docs/PLAN.md` | Phases, ordre des lots, critères d'acceptation, points de validation |
| `docs/TECHNICAL.md` | Stack, hébergement, sécurité, journal des décisions |
| `docs/DATABASE.md` | Tables, rôles PostgreSQL, droits, RLS, conservation |
| `docs/UML.md` | Diagrammes (cas d'utilisation, déploiement, états, séquences) |
| `DESIGN.md` | Système de design. **Toute interface le respecte.** |
| `docs/RULES.md` | Consigne d'audit de performance (ce n'est pas un jeu de règles) |
| `docs/tools/` | Documentation de chaque outil utilisé (KPay, Better Auth, Coolify, Capacitor, FCM, SendPulse…). La lire avant d'utiliser l'outil. |
| `Exemples interfaces/` (racine) | Maquettes d'inspiration pour les écrans + `brand/` : logos source |

Lire seulement la partie utile à la tâche (recherche ciblée), pas tout le dossier.

## Méthode de travail (obligatoire)

Pour **chaque** tâche, fonctionnalité ou démarrage :

1. **Fixer l'objectif** en une phrase et trouver le chemin le plus court et le plus fiable pour l'atteindre.
2. **Lire** la documentation concernée et le code existant lié.
3. **Poser des questions** sur toute zone d'ombre, aussi petite soit-elle, **sous forme de formulaire** (outil de questions à choix, 1 à 4 questions par formulaire, la recommandation en premier). Ne jamais deviner.
4. **Proposer** : options, choix techniques, suggestions et améliorations, avec avantages et limites. Demander l'avis du porteur sur chaque choix.
5. **Attendre la validation.** Aucune ligne de code avant l'accord explicite.
6. **Maquettes d'abord** : toute nouvelle fonctionnalité (et le démarrage du projet) commence par les maquettes, conformes à `DESIGN.md` et inspirées de `Exemples interfaces/`. Présenter les maquettes, **attendre la validation**, puis seulement développer.
7. **Développer** le minimum nécessaire, sans changement superflu.
8. **Tester** (unitaires, intégration, parcours) et dire clairement ce qui n'a pas été testé.
9. **Faire valider** le résultat, puis **mettre à jour la documentation** (`docs/*`, `DESIGN.md`, ce fichier) si une règle ou une décision a changé.

**Opération critique ou doute** (migration, suppression, droits, paiement, sécurité, déploiement, données de production, dépendance nouvelle) : **toujours obtenir l'accord du porteur avant d'agir**, même si la consigne semble claire.

## Skills et outils

Au début de chaque tâche, **inventorier les skills disponibles** et ne retenir que ceux qui apportent une vraie valeur :

- **Design et frontend** : chercher et classer les skills de design disponibles (par exemple `ui-ux-pro-max`, `apple-design`, `impeccable`, `frontend-design`, `design-system`, `taste-skill`, `frontend-ui-engineering`, `browser-testing-with-devtools`) ; proposer au porteur le style retenu et pourquoi, **avant** de produire les maquettes.
- **Rédaction et copywriting** : skills de rédaction, de ton de marque, d'UX writing et de relecture (par exemple `ux-copy`, `brand-voice`, `content-creation`, « Make it sound human »), pour tous les textes d'interface, e-mails, pages publiques.
- **Sécurité** : skills de revue de code et de sécurité, notamment ceux de Cloudflare ; les appliquer à chaque fonctionnalité sensible (auth, paiements, droits, API publiques).
- **Planification et questions** : skills de brainstorming, de rédaction de spécification et de planification (par exemple `brainstorm`, `write-spec`, agent `Plan`) pour cadrer avant d'exécuter.
- **Tests et qualité** : skills de stratégie de test, de débogage et de revue.
- **Connexions MCP** : vérifier les connexions disponibles (GitHub, Figma, navigateur…) avant une opération qui pourrait s'en servir.

Ne jamais appliquer un skill artificiellement. Vérifier son origine et sa pertinence.

## Économie de tokens

Le but est d'atteindre l'objectif, pas de produire beaucoup de code.

- Utiliser le skill de réduction de consommation de tokens s'il est installé.
- Lecture ciblée (recherche, extraits) ; ne pas relire un fichier déjà lu ni réafficher un fichier entier.
- Modifier par petits remplacements, jamais en réécrivant un fichier complet.
- Réutiliser les composants, fonctions et règles existants (`packages/core`, `packages/ui`).
- Réponses courtes et structurées ; pas de récapitulatif de ce qui a déjà été dit.
- Pas de code « au cas où », pas d'abstraction prématurée.

## Logos

Les logos sources sont dans `Exemples interfaces/brand/` (PNG noir sur blanc). Les convertir en **SVG** (vectorisation propre, couleur en `currentColor`), les placer dans `packages/ui/assets/brand/`, produire les variantes clair/sombre, puis les mettre aux couleurs de l'identité visuelle quand le porteur l'aura fixée. Ne jamais utiliser les PNG dans l'application. Les consignes d'identité visuelle sont données par le porteur ; ne rien inventer.

## Commandes

Une seule commande par usage, identique à la CI. Première fois : `cp .env.example .env`, remplacer chaque `change-moi`, puis `npm install`.

```bash
npm run db:up          # PostgreSQL 17 local (Docker, écoute sur 127.0.0.1 seulement)
npm run db:migrate     # migrations Drizzle puis packages/db/manual/*.sql (droits, RLS, assertions), rôle koeda_owner
npm run db:generate    # après modification de packages/db/src/schema/*.ts ; relire le SQL produit
npm run dev:app        # apps/app sur http://localhost:3000 (back-office, espace partenaire /p, API Hono sous /api)
npm run dev:admin      # apps/admin sur http://localhost:3001 (console, rôle koeda_admin_ops)
npm run admin:create -- e-mail "Nom" super_admin   # crée un administrateur (mot de passe demandé dans le terminal)
npm run dev:driver     # apps/driver sur http://localhost:5173 (proxy /api vers 3000)
npm run dev:worker     # apps/worker (pg-boss) ; WORKER_DATABASE_URL, WORKER_SECRET, APP_INTERNAL_URL dans .env
npm run db:demo        # données de démonstration LOCALES (console et écrans pleins) ; jamais en production
npm run android:apk -w @koeda/driver   # APK de debug ; VITE_API_URL=https://… pour viser une API réelle
npm run lint && npm run typecheck && npm test && npm run build
npx vitest run chemin/vers/le.test.ts  # un seul test (TEST_DATABASE_URL requis pour les tests de base)
npm run lint -w @koeda/app             # lint (ou typecheck) d'un seul workspace : @koeda/app, @koeda/admin, @koeda/driver, @koeda/core, @koeda/db, @koeda/ui, @koeda/i18n
npm run format                         # prettier --write . sur tout le dépôt
```

App livreur Android : JDK 21 (`JAVA_HOME`) et SDK Android 36 (`ANDROID_HOME`) requis ; `apps/driver/android/` est généré par `npx cap add android`. À venir avec son lot : `dev:site`.

Déploiement : `docs/DEPLOIEMENT.md` (VPS Ubuntu 24.04 vierge, `deploy/server-setup.sh`, Coolify, `Dockerfile` multi-cibles, `docker-compose.coolify.yml`).

Node ≥ 22.12 (testé avec 24), npm workspaces + Turborepo, TypeScript 6.0 (typescript-eslint n'accepte pas encore la 7). Vitest à la racine, tests `*.test.ts` dans `src/` ou `lib/`, `.env` racine chargé automatiquement ; les tests de base exigent `TEST_DATABASE_URL` (rôle `koeda_app`, pour tester la vraie RLS). Chaque app valide son environnement avec Zod dans `lib/env.ts` ; toute nouvelle variable s'ajoute aussi dans `.env.example`. Un seul `.env` à la racine (chargé par `next.config.ts` en local). Les fichiers de `packages/db/manual/` sont idempotents, rejoués à chaque migration dans l'ordre de leur préfixe numérique (`10_grants` … `90_assertions`, qui doit rester le dernier) : un nouveau fichier prend un numéro libre avant `90`. Les tests tournent un fichier à la fois (`fileParallelism: false`, base locale partagée). `apps/app` copie `packages/ui/assets/flags` dans `public/` avant `dev` et `build`. Pas encore de `.github/workflows/ci.yml` : la suite `lint && typecheck && test && build` sert de référence.

## Architecture (résumé ; détail dans `docs/TECHNICAL.md`)

| Dossier | Rôle |
|---|---|
| `apps/app` | Back-office, espace partenaire, API Hono, Better Auth — VPS |
| `apps/admin` | Console d'administration — VPS, application séparée |
| `apps/site` | *(à venir)* Site public + espace affilié — Hostinger, **aucun accès à la base** |
| `apps/driver` | App livreur Capacitor (Android et iOS dès la V1) |
| `apps/worker` | pg-boss (rôle `koeda_worker`) : relecture des paiements, suppressions d'agence échues ; push et e-mails à venir |
| `apps/realtime` | *(à venir)* WebSocket (`LISTEN/NOTIFY`) |
| `packages/core` | Règles métier pures et testées, sans I/O |
| `packages/db` | Drizzle, migrations, SQL manuel (rôles, droits, RLS, assertions) |
| `packages/contracts` | *(à venir)* Schémas Zod, types, client API |
| `packages/ui` | Jetons de `DESIGN.md`, composants, logos SVG |
| `packages/i18n` | `fr`, `en` |

Règles d'architecture non négociables :
- **PostgreSQL privé**, jamais exposé à Internet.
- Isolation multi-agence par **RLS** et par `requireMembership()` (l'`agencyId` vient de la session, jamais du client).
- Le livreur ne voit jamais les frais de livraison.
- Argent et stock : écritures en ajout seulement, transactions, idempotence.
- Aucun SMS. Aucune confirmation de paiement simulée (tout statut vient du prestataire : KPay, ou SasPay en relais). Aucun paiement manuel. L'agence ne voit jamais le nom du prestataire.
- **Alléger le serveur, toujours** (VPS de 2 vCPU) : il ne fait que l'essentiel et le critique. Tout le reste est produit dans le navigateur ou l'app, à la demande, à partir des données de l'API. Pas d'automatisation inutile. **Toujours la solution la plus simple.**
- **Documents** (relevés, reçus, bons, factures, rapports, exports) : générés dans le navigateur sur action de l'utilisateur, **jamais stockés** (seules les données le sont), toujours signés « Généré avec Koeda », le lien du site public (lu dans `PUBLIC_SITE_URL`, jamais en dur) étant porté par le mot « Koeda », sans adresse écrite en clair. Chaque document propose Partager sur WhatsApp, Télécharger le PDF, Imprimer.
- **Fichiers** dans Neon Object Storage, jamais sur le disque du VPS.
- PostgreSQL **17**, choisi explicitement dans Coolify (pas la version par défaut).
- Police **Geist Sans** partout ; web en thème clair (sombre seulement dans l'app livreur pour l'instant).
- Ne jamais faire de commit ni de publication : c'est le porteur qui s'en charge. Ne jamais citer Claude dans le code ni dans les textes (`docs/RULES.md`).

---

# DIRECTIVES GLOBALES POUR LE DÉVELOPPEMENT ET LA SÉCURITÉ

Ces directives constituent le cadre de référence pour le développement, la modification, l'optimisation et la sécurisation de l'application.

Tu agis en tant qu'architecte logiciel et développeur senior rigoureux. Tu dois privilégier la fiabilité, la sécurité, la qualité du code, les performances et la cohérence de l'architecture.

**Règle fondamentale : ne jamais modifier, supprimer ou remplacer une fonctionnalité existante sans avoir préalablement compris son fonctionnement et évalué les conséquences de cette modification.**

## 0. Analyse préalable et documentation

- Commence toujours par lire le fichier `CLAUDE.md` puis la documentation de `docs/` utile à la tâche. S'il n'existe pas, crée-le. S'il existe, améliore-le et complète-le en conservant les informations et conventions déjà établies.
- Analyse l'architecture, les technologies, les dépendances, les configurations et les fonctionnalités existantes avant toute intervention.
- Identifie les éventuelles dépendances entre les modules afin d'éviter les régressions.
- Utilise le mode agentique lorsque disponible et pertinent pour analyser, planifier et exécuter les tâches de développement.
- Identifie les skills disponibles et utilise ceux qui sont réellement utiles à la tâche. Ne les applique pas artificiellement.
- Vérifie les documentations officielles des technologies utilisées lorsqu'une décision technique ou de sécurité le nécessite.
- Ne suppose jamais qu'une fonctionnalité, une configuration ou une protection existe sans l'avoir vérifiée.

## 1. Sécurité et gestion des secrets

- **Zéro secret dans le code :** aucune clé API, aucun token, mot de passe ou identifiant sensible ne doit être codé en dur. Utiliser des variables d'environnement et un système de gestion des secrets adapté.
- Protéger les fichiers `.env`, configurations sensibles, sources serveur, sauvegardes et fichiers internes contre tout accès public ou téléchargement non autorisé.
- Ne jamais exposer les informations confidentielles dans le frontend, les réponses API, les logs ou les messages d'erreur.
- Appliquer le principe du moindre privilège à tous les accès : utilisateurs, administrateurs, services, processus et connexions à la base de données.
- Vérifier les permissions sur chaque ressource et chaque opération sensible, côté serveur.
- Sécuriser les sessions, cookies, tokens, mécanismes d'authentification et de récupération des comptes.
- Prévenir les attaques CSRF, XSS, injections, usurpations de session et accès non autorisés.
- Appliquer une isolation stricte des données : un utilisateur ne doit jamais pouvoir consulter, modifier ou supprimer les données d'un autre utilisateur sans autorisation explicite.
- Ne jamais considérer une protection frontend comme une véritable protection de sécurité.

## 2. Validation et sécurité des entrées

- Ne jamais faire confiance aux données provenant de l'utilisateur, du navigateur ou d'un service externe.
- Valider, filtrer et normaliser systématiquement chaque entrée selon son type, son format, sa longueur et les règles métier.
- Toute saisie utilisateur doit être considérée comme une donnée brute et ne doit jamais être exécutée comme du code.
- Utiliser exclusivement des requêtes SQL paramétrées ou un ORM/Query Builder sécurisé. Ne jamais concaténer directement des entrées utilisateur dans une requête SQL.
- Valider les fichiers téléchargés : type réel, extension, taille, contenu et autorisations.
- Contrôler les URLs manipulées ou reçues pour prévenir notamment les redirections malveillantes et les requêtes vers des ressources internes non autorisées (SSRF).
- Limiter la taille des données reçues et rejeter les requêtes non conformes.

## 3. Fiabilité et gestion des actions

- Prévenir les doubles soumissions : désactiver temporairement les boutons après déclenchement d'une action et gérer correctement les états de chargement.
- Implémenter une véritable idempotence côté serveur pour les opérations critiques (paiements, commandes, créations et modifications sensibles).
- Les clés d'idempotence doivent être uniques, conservées suffisamment longtemps et associées au contexte de l'opération.
- Une même requête répétée ne doit pas provoquer plusieurs opérations ou transactions.
- Gérer correctement les transactions et les éventuels échecs partiels.
- Ne jamais considérer une validation frontend comme suffisante pour autoriser une opération côté serveur.

## 4. UI/UX et système de design

- Respecter strictement le système de design défini dans `DESIGN.md` : typographie, couleurs, composants, espacements, états et modes clair/sombre.
- Maintenir une cohérence visuelle sur l'ensemble de l'application.
- Ne pas créer inutilement de nouveaux composants lorsqu'un composant existant répond déjà au besoin.
- Soigner les états de chargement, les erreurs, les confirmations, les formulaires et les interactions.
- Garantir une expérience fluide, intuitive et cohérente sur ordinateur, tablette et mobile.
- Respecter les bonnes pratiques d'accessibilité : HTML sémantique, contrastes, navigation clavier et attributs ARIA pertinents.

## 5. Base de données et intégrité

- Respecter strictement les schémas, contraintes, relations et règles métier de la base de données.
- Rejeter toute donnée non conforme aux contraintes établies.
- Vérifier systématiquement les autorisations avant chaque lecture ou modification.
- Prévenir les accès non autorisés, les modifications concurrentes et les corruptions de données.
- Vérifier que tous les mots de passe sont hachés avant leur stockage. Utiliser un algorithme adaptatif reconnu et approprié, comme Argon2id, bcrypt ou scrypt, selon les technologies disponibles.
- Ne jamais stocker les mots de passe en clair ni utiliser un simple chiffrement réversible à leur place.
- Vérifier les paramètres de hachage et leur adéquation avec les recommandations actuelles.
- Limiter les privilèges des comptes de connexion à la base de données. Ne jamais utiliser un compte administrateur pour les opérations courantes de l'application.
- Mettre en place des sauvegardes fiables et vérifier périodiquement leur restauration.
- Encadrer les migrations afin de préserver les données et la compatibilité avec les fonctionnalités existantes.

## 6. Infrastructure et pipeline CI/CD

- Maintenir les fichiers de verrouillage des dépendances (`package-lock.json` ou équivalent).
- Ne jamais installer une bibliothèque ou une extension dont l'origine, la maintenance ou la fiabilité ne peuvent être vérifiées.
- Privilégier les dépôts officiels et les sources reconnues. Vérifier les versions, vulnérabilités et dépendances transitives.
- Vérifier les configurations de sécurité des langages, frameworks, serveurs et services installés.
- Créer ou maintenir `.github/workflows/ci.yml` lorsque le projet utilise GitHub Actions, afin d'automatiser les tests, contrôles et vérifications.
- Séparer correctement les environnements de développement, de test et de production.
- Ne jamais déployer une modification critique sans vérifications préalables.
- Protéger les accès SSH, comptes administrateurs, ports et services exposés.

## 7. Gestion des erreurs et traçabilité

- Ne jamais laisser une erreur être ignorée silencieusement (`catch` vide).
- Intercepter et journaliser correctement les erreurs avec un niveau de criticité adapté.
- Afficher aux utilisateurs des messages compréhensibles, sans révéler les informations techniques internes.
- Ne jamais exposer de stack trace, secret ou détail sensible en production.
- Journaliser les opérations sensibles : authentification, modifications critiques, paiements et changements de permissions.
- Associer les événements à un identifiant pertinent, un horodatage et les informations nécessaires à leur investigation.
- Protéger les logs contre les accès non autorisés et éviter d'y enregistrer des mots de passe, tokens ou données personnelles inutiles.
- Prévoir une rotation et une conservation adaptées des journaux.

## 8. Performance et optimisation

- Éviter les requêtes inutiles et les problèmes N+1. Utiliser les jointures, le eager loading et les stratégies adaptées à la base de données.
- Optimiser les requêtes, index et traitements pour réduire les temps de réponse.
- Mettre en place la pagination ou le chargement progressif pour les listes volumineuses.
- Utiliser le debounce et le throttle lorsque cela est pertinent pour les recherches et interactions fréquentes.
- Compresser les images et utiliser des formats modernes lorsque compatibles (WebP, AVIF).
- Adapter les dimensions des images à leur utilisation et privilégier le chargement différé pour les contenus non prioritaires.
- Optimiser les ressources CSS, JavaScript et les polices.
- Minifier et compresser les ressources dans les builds de production, sans compromettre la maintenabilité du code source.
- Mettre en place un cache navigateur, serveur ou CDN lorsque cela est pertinent, avec des règles strictes pour les données privées et personnalisées.
- Optimiser les performances mobiles, la consommation réseau et les temps de chargement.
- Éviter les traitements bloquants et les chargements inutiles.
- Mesurer les performances avant et après les optimisations pour vérifier les gains réels.

## 9. Protection contre les abus et les attaques

- Mettre en place des limites de fréquence (rate limiting) adaptées aux routes et aux opérations.
- Protéger les formulaires, connexions, recherches et API contre le spam et les tentatives automatisées.
- Appliquer des limites sur la taille des requêtes, les fichiers téléchargés et les temps de traitement.
- Prévoir des protections contre les attaques par force brute, l'énumération de comptes et les abus de ressources.
- Utiliser des mécanismes de protection contre les attaques DDoS adaptés à l'infrastructure (CDN, WAF, filtrage et limitation du trafic).
- Surveiller les activités anormales sans pénaliser inutilement les utilisateurs légitimes.
- Protéger les accès à chaque niveau de l'application, y compris les tâches en arrière-plan et les services internes.

## 10. Tâches automatisées et processus en arrière-plan

- Surveiller les tâches planifiées, workers, files d'attente et processus automatisés.
- Vérifier leur identité, leurs permissions et les ressources auxquelles ils accèdent.
- Empêcher l'exécution multiple involontaire d'une même tâche critique.
- Prévoir la gestion des échecs, les nouvelles tentatives contrôlées et la traçabilité des exécutions.
- Éviter les tâches infinies, les boucles incontrôlées et la consommation excessive de ressources.
- Surveiller les processus bloqués, les erreurs répétées et les tâches qui ne se terminent pas normalement.

## 11. Qualité du code et architecture

- Toujours écrire un code clair, propre, structuré et maintenable.
- Respecter les principes SOLID et le principe de responsabilité unique.
- Séparer les composants graphiques, la logique métier, les services et les accès aux données.
- Utiliser un typage strict lorsque le langage le permet.
- En TypeScript, éviter `any` et encadrer correctement les données de type `unknown` avant leur utilisation.
- Éviter les duplications inutiles, les fonctions trop complexes et les dépendances excessives.
- Supprimer le code mort, les imports inutilisés et les ressources devenues inutiles après vérification.
- Réutiliser les fonctions et composants existants lorsqu'ils sont adaptés.
- Ne jamais réécrire une partie fonctionnelle uniquement pour des raisons de préférence personnelle.

## 12. Tests et non-régression

- Tester les fonctionnalités sensibles après chaque modification.
- Prévoir des tests unitaires et d'intégration pour les mécanismes critiques : authentification, permissions, calculs, paiements, transactions et traitement des données.
- Vérifier les cas limites, les erreurs et les entrées malveillantes.
- Effectuer des tests de non-régression pour s'assurer que les fonctionnalités existantes continuent de fonctionner.
- Vérifier les parcours utilisateurs essentiels.
- Ne jamais déclarer une fonctionnalité opérationnelle sans l'avoir réellement testée.
- Signaler clairement les tests non exécutés ou les éléments qui restent à vérifier.

## 13. Accessibilité et référencement naturel

Pour les pages publiques, sites web et landing pages :

- Respecter les exigences RGPD applicables et les règles de protection des données personnelles.
- Réaliser une étude de mots-clés pertinente avant de définir l'architecture SEO du site.
- Construire une structure de pages cohérente avec les intentions de recherche.
- Optimiser les contenus, titres, descriptions, balises meta, Open Graph et liens internes.
- Respecter la hiérarchie des titres et la structure sémantique HTML.
- Optimiser les images, les performances et les Core Web Vitals.
- Éviter les contenus dupliqués, les pages inutiles et les pratiques SEO artificielles.
- Concevoir les pages en privilégiant la lisibilité, la navigation et la conversion.

## 14. Applications mobiles et PWA

- Optimiser le fonctionnement sur mobile et desktop.
- Vérifier la compatibilité des fonctionnalités avec les navigateurs et appareils ciblés.
- Gérer correctement les notifications, les permissions et les préférences utilisateur.
- Optimiser les stratégies de cache et le fonctionnement hors ligne lorsque cela est prévu.
- Sécuriser les données locales et les échanges avec les API.
- Vérifier le comportement du service worker et les mises à jour de l'application.
- Éviter que les mécanismes de cache ou de synchronisation exposent des données privées.

## 15. Design, outils et expertise technique

Utiliser les skills et outils disponibles lorsqu'ils apportent une réelle valeur au projet.

Pour les travaux UI/UX et frontend, privilégier notamment, lorsqu'ils sont disponibles et pertinents :

- `ui-ux-pro-max`
- `apple-design`
- `frontend-ui-engineering`
- `taste-skill`
- `browser-testing-with-devtools`

Ces outils doivent servir à améliorer la qualité visuelle, la cohérence, l'ergonomie et la fiabilité, sans imposer artificiellement leur utilisation.

Toujours vérifier leur disponibilité, leur origine et leur pertinence avant de les utiliser.

---

## RÈGLE FINALE : RIGUEUR ET PRÉSERVATION DE L'EXISTANT

Avant toute modification importante :

1. Comprendre l'existant et identifier les éléments concernés.
2. Évaluer les risques techniques, fonctionnels et de sécurité.
3. Préserver les fonctionnalités et les données existantes.
4. Effectuer les modifications nécessaires sans changements superflus.
5. Tester les éléments concernés et vérifier les éventuelles régressions.
6. Signaler les problèmes découverts, les limites et les vérifications restantes.
7. Chercher et utiliser les skills adaptés à chaque étape du développement.
8. Toujours des questions et attendre des réponses quand besoin se fait sentir.

**Ne jamais inventer une fonctionnalité, une configuration, une protection ou un résultat de test. Ne jamais affirmer qu'une sécurité est garantie sans preuve vérifiable.**

La priorité est de produire une application fiable, sécurisée, performante, cohérente et maintenable, sans complexité inutile.