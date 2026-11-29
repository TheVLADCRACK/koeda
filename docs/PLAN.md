# PLAN.md — Koeda (stratégie et planification)

> Plan du projet entier, à suivre sans improviser. Il applique le cahier des charges (`docs/CAHIER DES CHARGES KOEDA.md`, qui fait foi) et les décisions du 20 novembre 2026. Chaque phase et chaque lot se terminent par une **validation du porteur**. Ce fichier est mis à jour à chaque changement de décision.
>
> **Statut** : **validé par le porteur le 20/11/2026.**

## 0. Principes qui guident tout le plan

1. **Le plus simple qui marche.** Pas d'automatisation inutile, pas d'abstraction « au cas où ».
2. **Serveur allégé.** Le VPS (2 vCPU, 8 Go, Brésil) garde les données et les règles critiques ; documents, rapports, exports et calculs d'affichage se font dans le navigateur ou l'app, à la demande.
3. **Maquettes avant le code**, sauf le prototype jetable de la phase 0, qui lève les risques techniques.
4. **Les risques d'abord** : notification sonore, mises à jour sans réinstallation, démarrage 0,1 s, latence, KPay.
5. **Pilote au plus tôt** : dès que le cœur (commandes → livreur → argent) fonctionne, avec le strict minimum de plateforme autour.
6. **Rien n'est « fini » sans tests verts et validation du porteur.** Pas de commit ni de publication par Claude (le porteur s'en charge).

## 1. Grands objectifs : moyens comparés et moyen retenu

### 1.1 Identité visuelle

- **Objectif** : une identité claire, légère, réutilisable par l'application et le site. **Réussite** : logo SVG net dès 16 px, palette validée (contraste 7:1 dans l'app livreur), favicons distincts par espace.

| Moyen | Efficacité | Coût (temps, tokens) | Qualité | Risque |
|---|---|---|---|---|
| A. Vectorisation automatique (potrace) puis nettoyage à la main | Haute | Faible | Bonne après nettoyage | Courbes parasites à corriger |
| B. Redessin complet à la main en SVG | Moyenne | Élevé | Excellente | Écart visible avec le dessin d'origine |
| C. Outil externe (Figma, service en ligne) | Moyenne | Moyen | Bonne | Dépendance, aller-retour manuel |

- **Retenu : A**, fidèle et légèrement nettoyé (décision du 20/11). Potrace n'est pas installé : demande d'accord avant toute installation (dépendance nouvelle), sinon vectorisation manuelle des formes simples du logo.
- **Palette** : 3 directions présentées dans `maquettes/maquette.html` (section Identité), testées sur le logo, un écran du back-office et un écran de l'app livreur.

### 1.2 Maquettes

- **Objectif** : voir et valider chaque écran avant le code. **Réussite** : chaque espace validé, puis validation finale ; maquettes conformes à `DESIGN.md`.

| Moyen | Efficacité | Coût | Qualité | Risque |
|---|---|---|---|---|
| A. Un fichier HTML autonome (`maquettes/maquette.html`), CSS et SVG intégrés | Haute | Moyen | Fidèle au rendu réel (vraies polices, vrais états) | Fichier volumineux : à découper par sections |
| B. Figma | Moyenne | Élevé (aller-retour) | Bonne | Écart entre maquette et code |
| C. Maquettes directement en composants de l'application | Haute plus tard | Élevé maintenant | Excellente | On code avant la validation (contraire à la méthode) |

- **Retenu : A**, comme demandé. Les jetons CSS des maquettes seront repris tels quels dans `packages/ui` : rien n'est perdu.
- Ordre : **back-office agence → app livreur → espace partenaire → console essentielle** (l'espace affilié est reporté après le lancement).
- Web en thème clair ; bascule clair/sombre seulement pour les écrans de l'app livreur ; bascule ordinateur/mobile partout.

### 1.3 Prototype de la phase 0 (risques techniques)

- **Objectif** : savoir, avant de figer l'app livreur, si les exigences tiennent sur de vrais téléphones. **Réussite** : rapport chiffré sur chaque point ci-dessous.

| Point | Moyen retenu | Mesure |
|---|---|---|
| Son de notification app fermée, écran éteint | Capacitor + `@capacitor/push-notifications`, canal Android avec son, FCM haute priorité ; APNs sur iPhone | 5 téléphones Android (Tecno, Itel, Infinix, Android 8…) + 1 iPhone : taux de réception, délai |
| Mises à jour sans réinstallation | Mécanisme maison : manifeste signé, fichiers modifiés, application au démarrage, retour arrière | Mise à jour appliquée, signature falsifiée rejetée, retour arrière après échec |
| Démarrage 0,1 s, < 10 Mo | Interface sans framework lourd, données locales affichées tout de suite | Temps de démarrage à froid et à chaud, poids de l'APK |
| Latence | Mesure depuis Douala et Yaoundé vers le VPS (Brésil) | 3G et 4G |
| Session de l'app | Better Auth + plugin Bearer, jeton en stockage sécurisé | Connexion par code, révocation à distance |
| KPay | Paiement de bout en bout en mode test | Réussite, échec, attente, webhook rejoué |

- Code **jetable**, dans un dossier séparé (`prototypes/`), jamais réutilisé tel quel. Lancé **pendant les maquettes**, juste après la validation de ce plan (décision du 20/11).

### 1.4 Socle technique

- **Objectif** : une base sûre et légère sur laquelle tous les lots s'appuient. **Réussite** : `npm run lint && npm run typecheck && npm test && npm run build` vert ; base privée ; RLS active et testée ; déploiement préproduction automatique.

| Moyen | Avantage | Limite |
|---|---|---|
| A. Monorepo npm workspaces + Turborepo, Next.js, Hono, Drizzle, Better Auth (stack du cahier) | Déjà décidé, types partagés, un seul dépôt | Plusieurs apps à configurer |
| B. Une seule application Next.js pour tout | Moins de configuration | Contraire à la séparation exigée (console, site sans base) |

- **Retenu : A** (cahier, 11.3 et 11.13).

### 1.5 Modules de l'application

- **Moyen retenu pour chaque lot** : règles métier pures et testées dans `packages/core` d'abord, puis base (schéma + droits + RLS), puis API, puis écrans fidèles aux maquettes. Comparaison écartée : coder les écrans d'abord (rapide à montrer, mais règles d'argent dispersées et mal testées).

### 1.6 Mise en production et pilote

- **Objectif** : 2 à 3 agences pilotes utilisent Koeda chaque jour. **Réussite** : indicateurs du cahier (14.4).
- **Retenu** : préproduction (`develop`) puis production (`main`) par Coolify ; sauvegarde **et restauration testée** avant la première agence ; pilote gratuit (essai prolongé depuis la console).

## 2. Phases

| Phase | Contenu | Livrable | Validation |
|---|---|---|---|
| **A. Cadrage** | Étapes 1 à 3 | Documentation à jour, ce plan | Plan validé |
| **B. Identité** | Logo SVG, palette (3 directions), typographie, favicons par espace, icônes d'app, éléments graphiques | Section « Identité » de `maquettes/maquette.html`, `packages/ui/assets/brand/`, `DESIGN.md` § 7 | Identité validée |
| **C. Maquettes** | Back-office → app livreur → espace partenaire → console essentielle | `maquettes/maquette.html` | Après chaque espace, puis finale |
| **P0. Prototype** (en parallèle de C) | Points du § 1.3 | `prototypes/` + rapport chiffré | Rapport validé avant la fin des maquettes de l'app livreur |
| **D. Socle** | Lot 0 | Monorepo, infrastructure, CI | Lot validé |
| **E. Développement** | Lots 1 à 8 | Application | Chaque lot |
| **F. Pilote** | Mise en production, 2 à 3 agences | Mesures du pilote | Bilan validé |
| **G. Site public** | Accueil, fonctionnalités, tarifs, téléchargement de l'APK, page d'état ; espace affilié ensuite | `apps/site` | Même méthode : questions → maquettes → code |

## 3. Ordre de développement

**Ta proposition** : socle → back-office agence → app livreur → caisse, relevés, reversements → stock → abonnement et parrainage → console → espace partenaire → espace affilié.

**Proposé** (même logique, deux ajustements) :

| # | Lot | Pourquoi à cette place |
|---|---|---|
| 0 | Socle technique | Tout en dépend |
| 1 | Comptes, agence, équipe | Inscription, onboarding, permissions : prérequis de tout écran |
| 2 | Commandes et pipeline (back-office) | Cœur du produit |
| 3 | App livreur et temps réel | Ferme la boucle commande → livraison |
| 4 | Argent : caisse, relevés, reversements | Ce que les agences veulent chaque soir |
| **5** | **Plateforme minimale du pilote** : console essentielle (connexion admin, agences, prolonger l'essai, maintenance, erreurs) + chat de support + FAQ | **Ajustement 1** : sans elle, on ne peut ni accompagner ni prolonger l'essai des agences pilotes. **Le pilote démarre ici.** |
| 6 | Stock des partenaires | Utile à 3 agences sur 4, mais pas bloquant pour démarrer le pilote |
| 7 | Pilotage, statistiques, RH et paie simple | Tableau de bord, statistiques permanentes, purge 90 jours, journal, RH |
| 8 | Abonnement KPay, parrainage, reste de la console essentielle | **Ajustement 2** : le pilote est gratuit ; le paiement doit être prêt à la fin du pilote, pas avant |
| 9 | Espace partenaire | Facultatif, fin du MVP (cahier) |
| — | Espace affilié | Après le lancement (décision du 20/11) |

## 4. Lots

Chaque lot suit : rappel de l'objectif et des écrans de `maquette.html` → questions éventuelles → `packages/core` + tests → base (schéma, droits, RLS, assertions) → API → écrans → tests → compte rendu → validation.

### Lot 0 — Socle technique

- **Contenu** : monorepo (`apps/*`, `packages/*`), TypeScript strict, lint, Vitest, Turborepo ; validation des variables d'environnement (`lib/env.ts`, `.env.example`) ; VPS : Coolify, PostgreSQL 17 sur réseau privé, rôles PostgreSQL au moindre privilège, sauvegardes vers Neon Object Storage **et restauration testée** ; sous-domaines de `koeda.nerix.site` ; CI GitHub Actions ; préproduction sur `develop`.
- **Livrables** : dépôt prêt, `npm run dev:*` et la commande de vérification fonctionnent ; base vide déployée ; CLAUDE.md « Commandes » complété.
- **Acceptation** : CI verte ; base injoignable depuis Internet (vérifié) ; une restauration réussie ; aucun secret dans le dépôt.
- **Tests** : script de vérification des ports ; test de RLS sur une table témoin (une agence ne lit pas l'autre).
- **Risques** : mémoire du VPS (seuils surveillés) ; configuration Coolify du monorepo (base directory, watch paths).

### Lot 1 — Comptes, agence, équipe

- **Contenu** : référentiels (54 pays, devises, fuseaux) ; inscription (pays avant téléphone, WhatsApp, CGU, case marketing), Google, Apple, code e-mail, Turnstile ; mot de passe oublié en 4 étapes ; onboarding (agence, questionnaire versionné, livreurs, partenaires, première commande, notifications) ; équipe : rôles modèles, permissions à la carte ; sessions et appareils ; i18n fr/en ; bandeau « Activer les notifications ».
- **Acceptation** : une agence s'inscrit et arrive au pipeline en moins de 10 minutes ; un utilisateur sans droit ne voit ni n'appelle une action interdite (vérifié côté API).
- **Tests** : unitaires (permissions, formats de téléphone, devises) ; intégration (inscription, blocage après 5 échecs, isolation entre agences) ; parcours complet d'inscription.
- **Risques** : configuration de « Se connecter avec Apple » (compte développeur Apple requis).

### Lot 2 — Commandes et pipeline

- **Contenu** : partenaires (fiche, numéros de reversement, classement) ; zones et tarifs facultatifs ; motifs ; **analyseur WhatsApp** (`packages/core`) ; nouvelle commande (collage, formulaire, Créer / Créer et lancer) ; types Livraison / Expédition / Retour ; pipeline (À affecter, Prêtes à lancer, En cours, Terminées), minuteurs, heures du jour, bandeau rouge ; détail et historique ; statuts, report (simple trace), Dupliquer ; recherche, filtres, rappels ; liste noire ; archives (filtre de 5 h) ; son des nouvelles commandes.
- **Acceptation** : les 8 cas de l'annexe C passent ; pipeline affiché en moins de 0,5 s avec 300 commandes ; raccourcis clavier (`N`, `/`, `A`).
- **Tests** : unitaires (analyseur, machine à états, créneaux horaires, doublons) ; intégration (création, lancement, droits) ; parcours coller → créer → affecter → lancer.
- **Risques** : messages WhatsApp réels plus désordonnés que prévu → corpus enrichi pendant le pilote.

### Lot 3 — App livreur et temps réel

- **Contenu** : `apps/driver` (Capacitor, Android et iOS) : connexion par numéro + code, session Bearer, réception sonore, À livrer / Terminées, fiche, Livrée / Annulée / Échec avec Reporter, Mon activité, hors ligne (SQLite, file d'actions, idempotence, conflits), aide au réglage de la batterie, thème clair/sombre, mises à jour sans réinstallation (issues du prototype) ; `apps/realtime` (WebSocket + `LISTEN/NOTIFY`), `apps/worker` (outbox → FCM/APNs) ; côté back-office : livreurs (ajout, code d'activation, partage de l'app, suspension) ; **page de téléchargement minimale** de l'APK.
- **Acceptation** : commande lancée reçue avec son, app fermée, sur les téléphones du pilote ; < 250 ms côté serveur ; démarrage et poids mesurés et présentés ; une journée d'actions hors ligne synchronisée sans doublon ; le livreur ne voit jamais les frais (vérifié côté API).
- **Tests** : unitaires (synchronisation, conflits) ; intégration (idempotence des actions) ; tests sur 3 Android réels + iPhone, en 3G simulée et en mode avion.
- **Risques** : optimisation de batterie des marques (Tecno, Itel, Infinix) ; règles de l'App Store pour les mises à jour ; délai de validation Apple.

### Lot 4 — Argent

- **Contenu** : écritures en ajout seulement ; caisse du jour et fiche de caisse d'un livreur, versements, écarts, colis à rendre ; relevé du soir (rappel à l'heure choisie, PDF généré dans le navigateur, partage WhatsApp) ; reversements à faire, reçus ; solde négatif et paiements reçus ; contestations ; frais d'expédition et marge.
- **Acceptation** : l'exemple chiffré de la section 9 du cahier donne exactement 26 800 / 20 300 / 6 500 / 4 500 ; aucune écriture ne peut être modifiée ou supprimée (vérifié en base) ; PDF identique d'une génération à l'autre.
- **Tests** : unitaires (toutes les formules de la section 9, arrondis, devises à décimales) ; intégration (transaction, rejeu sans double effet) ; parcours livré → versement → relevé → reversement.
- **Risques** : erreurs d'arrondi sur les devises à décimales ; poids de la génération PDF dans le navigateur sur un ordinateur ancien.

### Lot 5 — Plateforme minimale du pilote (le pilote démarre ici)

- **Contenu** : `apps/admin` : connexion (mot de passe + code e-mail), agences et fiche agence, prolonger l'essai / offrir des jours, maintenance, erreurs regroupées et santé des services, journal admin ; chat de support (texte, images, PDF, captures) + FAQ, réponses depuis la console ; centre de notifications et Web Push du back-office ; mise en production.
- **Acceptation** : une agence pilote est accompagnée de bout en bout depuis la console ; une erreur côté agence apparaît dans la console avec son code de référence ; restauration de sauvegarde retestée en production.
- **Tests** : intégration (droits super admin / support, journal) ; parcours support complet.
- **Risques** : charge de support pendant le pilote.

### Lot 6 — Stock des partenaires

- **Contenu** : produits par partenaire, mouvements (jamais de saisie directe), bons de réception (PDF navigateur), vérification au retour du livreur, inventaire du jour, alertes de seuil.
- **Acceptation** : quantités toujours égales à la somme des mouvements ; commande bloquée si stock insuffisant.
- **Tests** : unitaires (quantités, mouvements) ; intégration (lancement → sortie, échec → rendu).
- **Risques** : produits identiques chez deux partenaires (nom du partenaire toujours affiché).

### Lot 7 — Pilotage, statistiques, RH

- **Contenu** : tableau de bord du jour, statistiques permanentes (agrégats de nuit), exports générés dans le navigateur, journal d'activité, purge à 90 jours, RH et paie simple (8.20), commission fixe par livraison.
- **Acceptation** : chiffres du tableau de bord identiques aux écritures ; après purge, plus aucune donnée personnelle et statistiques inchangées.
- **Tests** : unitaires (agrégats, paie) ; intégration (purge idempotente).
- **Risques** : conservation comptable (OHADA) à confirmer avant la première purge réelle (90 jours après le début du pilote).

### Lot 8 — Abonnement, parrainage, console essentielle complète

- **Contenu** : formules et prix par pays, page Abonnement (souscription en 4 étapes, historique, factures PDF navigateur), KPay (initiation, webhook signé, relecture, contrôle de nuit), carte USD si pays non couvert, rappels J-14/J-7, J0, J+3, blocage J+7 ; parrainage (lien, 7 jours / 14 jours, anti-abus) ; console : abonnements et paiements, tarifs, parrainage, suppression définitive.
- **Acceptation** : un webhook rejoué ou falsifié n'a aucun effet ; aucun prix décidé par le navigateur ; parcours complet en mode test KPay (réussite, échec, attente).
- **Tests** : unitaires (prorata, renouvellement anticipé, jours offerts, parrainage) ; intégration (webhooks) ; parcours de paiement.
- **Risques** : couverture réelle de KPay par pays ; frais KPay sur les petites formules.

### Lot 9 — Espace partenaire

- **Contenu** : compte partenaire (e-mail, WhatsApp, mot de passe), rattachement aux agences, Mes commandes (+ nouvelle commande avec son côté agence), Mon argent, Mon stock et mes chiffres ; frais visibles après la fin de la commande.
- **Acceptation** : un partenaire relié à deux agences ne voit que ses données, agence par agence (vérifié par RLS).
- **Tests** : intégration (isolation partenaire) ; parcours nouvelle commande → pipeline de l'agence.
- **Risques** : limite de 3 partenaires connectés en Essentiel.

## 5. Points de validation avec le porteur

1. Ce plan.
2. Identité (phase B).
3. Maquettes : back-office, puis app livreur, puis espace partenaire, puis console ; puis validation finale.
4. Rapport du prototype de la phase 0.
5. Fin de chaque lot (0 à 9).
6. Avant chaque opération critique : migration, suppression, droits, paiement, sécurité, déploiement, nouvelle dépendance.
7. Bilan du pilote.

## 6. Hors périmètre du MVP

Espace affilié et programme d'affiliation ; site public complet (seule la page de téléchargement de l'APK est faite au lot 3) ; assistant automatique du support ; API WhatsApp Business ; Google Play ; mode sombre du web ; analytique avancée de la console (MRR, cohortes, LTV/CAC), centre d'alertes, pilotage technique fin, lecture des journaux détaillés ; import Excel/CSV ; glisser-déposer du pipeline ; multi-villes dans l'interface ; cotisations sociales et bulletins de paie ; preuve de livraison, GPS, optimisation de tournées ; paiement Mobile Money à la porte ; reversement automatique ; SMS (jamais).

## 7. Questions restantes (à régler avant la phase concernée)

| Avant | Question |
|---|---|
| P0 | ~~Téléphones de test~~ **Réglé le 20/11** : Samsung S23, Redmi 13C, Google Pixel 8, Itel, Tecno, Huawei, Infinix, iPhone 14. Reste à savoir si l'un d'eux est sous Android 8 ou plus ancien. |
| P0 / lot 3 | Compte développeur Apple ouvert (nécessaire pour iOS et « Se connecter avec Apple ») ? |
| Lot 0 | Accès au dépôt GitHub (le connecteur GitHub demande une autorisation via `/mcp`) et au compte Neon Object Storage |
| Lot 5 | Agences pilotes identifiées (2 à 3, dont une avec stock et une qui fait des expéditions) ? |
| Lot 7 | Durée de conservation comptable (OHADA), avis d'un expert-comptable |
| Lot 8 | Grille de frais KPay et pays couverts |
