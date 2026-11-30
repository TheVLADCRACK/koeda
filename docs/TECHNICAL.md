# TECHNICAL.md — Koeda (stack et décisions)

> Toute décision technique nouvelle est ajoutée au journal des décisions (§ 12), avec sa date et sa raison. Ne jamais contredire ce fichier sans accord du porteur.

> **Principe permanent : alléger le serveur.** Le VPS (2 vCPU, 8 Go) ne fait que l'essentiel et le critique : données, droits, argent, stock, paiements, temps réel, push. Documents (relevés, reçus, bons, factures, rapports, exports) et calculs d'affichage sont produits **dans le navigateur ou l'app, à la demande**, à partir des données de l'API, et **jamais stockés**. Aucune tâche planifiée non essentielle. Toujours la solution la plus simple.

## 1. Vue d'ensemble

```
Internet ──► Traefik (Coolify, SSL) ──┬─► apps/app      (Next.js : back-office, espace partenaire, API Hono, Better Auth)
                                       ├─► apps/admin    (Next.js : console d'administration)
                                       └─► apps/realtime (WebSocket)
                                                │
                                   réseau privé Docker (aucun port public)
                                                │
                                       PostgreSQL 17 ◄── apps/worker (pg-boss : tâches, push, contrôles)

Hostinger ──► apps/site (site public + portail des affiliés) ──► API de apps/app (HTTPS)
Téléphones ──► apps/driver (Capacitor) ──► API + WebSocket ; ◄── push FCM (Google)
Neon Object Storage (compatible S3, jamais le disque du VPS) : fichiers, APK, mises à jour de l'app livreur, sauvegardes
```

## 2. Dépôt (un seul dépôt GitHub)

| Dossier | Rôle | Hébergement | Accès base |
|---|---|---|---|
| `apps/app` | Back-office agence, espace partenaire, API (`/api/*`, Hono), authentification (Better Auth) | VPS | Oui (rôle `koeda_app`) |
| `apps/admin` | Console d'administration | VPS, sous-domaine `admin.` | Oui (rôle `koeda_admin_ops`) |
| `apps/site` | Site public, page de téléchargement de l'APK, page d'état, **portail des affiliés** (`/affilies`) | Hostinger | **Jamais** (appels API) |
| `apps/driver` | App livreur Capacitor (Android et iOS dès la V1) | APK sur le site public, App Store pour iOS | Jamais (API) |
| `apps/worker` | Files et tâches planifiées (pg-boss), push FCM, Web Push, e-mails, contrôles KPay | VPS | Oui (rôle `koeda_worker`) |
| `apps/realtime` | WebSocket, écoute `LISTEN/NOTIFY` | VPS | Oui (rôle `koeda_realtime`, lecture + écoute) |
| `packages/core` | Règles métier pures (statuts, calculs, créneaux, analyseur WhatsApp, facturation, parrainage), testées, sans I/O | — | — |
| `packages/db` | Schéma Drizzle, migrations, fichiers SQL manuels (rôles, droits, RLS, assertions) | — | — |
| `packages/contracts` | Schémas Zod partagés, types, client API typé | — | — |
| `packages/ui` | Jetons de design, composants partagés, logos SVG | — | — |
| `packages/i18n` | Dictionnaires `fr`, `en` | — | — |
| `docs/` | Cahier des charges, PROJECT, TECHNICAL, DATABASE, UML, DESIGN, `tools/` | — | — |
| `Exemples interfaces/` | Maquettes d'inspiration et logos source | — | — |

Monorepo **npm workspaces + Turborepo**. Les packages sont consommés en source (`transpilePackages`), sans étape de build.

## 3. Stack

| Couche | Choix | Remarques |
|---|---|---|
| Langage | TypeScript strict partout | Pas de `any` ; `unknown` validé par Zod |
| Web | Next.js (App Router), mode `standalone`, Tailwind CSS, shadcn/ui | Rendu serveur par défaut, JS client minimal |
| API | Hono montée dans `apps/app` (`app/api/[[...route]]`), Zod, contrat OpenAPI | Format d'erreur unique (§ 8) |
| Base | PostgreSQL 17 sur le VPS, **réseau privé uniquement** | Version choisie explicitement dans Coolify (défaut : 18) ; voir `DATABASE.md` |
| ORM | Drizzle | Migrations versionnées + SQL manuel |
| Auth | **Better Auth** auto-hébergé dans `apps/app` | Google, Apple, e-mail + mot de passe, code e-mail, sessions révocables ; plugin maison « code d'activation livreur » ; code e-mail pour les affiliés ; instance/règles admin séparées (code e-mail à chaque connexion admin) |
| Temps réel | `apps/realtime` (`ws` ou Socket.IO) + `LISTEN/NOTIFY` alimenté par l'outbox | Repli : interrogation 15 s (web), 30 s (app au premier plan) |
| Files / cron | pg-boss dans `apps/worker` | Pas de Redis ; pas de cron GitHub pour la logique métier |
| Fichiers | **Neon Object Storage** (compatible S3), URL signées courtes ; jamais le disque du VPS | Logos, pièces du support, preuves de reversement, APK, fichiers de mise à jour, sauvegardes. Aucun document généré. |
| App livreur | **Capacitor, Android et iOS**, interface web légère (pas de framework lourd), `@capacitor-community/sqlite`, `@capacitor/push-notifications` (canaux Android avec son, APNs via FCM pour iOS), jeton Better Auth par le plugin **Bearer**, stockage sécurisé du jeton | < 10 Mo, démarrage 0,1 s, < 10 Mo de données par jour ; Android 8 → 17, iOS : minimum de Capacitor 8 [À VÉRIFIER] |
| Mises à jour livreur | **Mécanisme maison, sans service externe** : manifeste signé (clé publique embarquée dans l'app, algorithme choisi au prototype), téléchargement des seuls fichiers modifiés, vérification des empreintes, application au démarrage ou immédiate, retour automatique en cas d'échec ; nouvelle version de l'app seulement si la partie native change | Piloté depuis la console (`app_releases`) ; prototypé en phase 0 |
| Push web | Web Push (VAPID) | Back-office et espace partenaire |
| Push livreur | FCM haute priorité, canal `nouvelle_commande` (son personnalisé, choisi **avant** la première publication) | |
| PDF et documents | **Générés dans le navigateur, sur action de l'utilisateur**, à partir des données de l'API ; jamais stockés ; pied de page « Généré avec Koeda » + lien `PUBLIC_SITE_URL` | Relevés, reçus, bons, factures (instantané), rapports, exports |
| Paiement abonnements | KPay : initiation, webhook signé `/api/kpay/webhook`, relecture du paiement, contrôle de nuit | Jamais de confirmation simulée ; aucun paiement manuel ; carte facturée en USD si KPay ne couvre pas le pays |
| E-mails | SendPulse (SMTP/API) | Codes, factures, rappels |
| WhatsApp sortant | Liens `wa.me` pré-remplis (agences et console, gratuit). Messages de la plateforme par e-mail + notification dans l'app au lancement | API WhatsApp Business plus tard |
| Support | Chat + FAQ, réponses depuis la console | Assistant automatique plus tard (FAQ uniquement, jamais de données de commandes) |
| Anti-robot | Cloudflare Turnstile | |
| Supervision | Console (§ 9) + Uptime Kuma ; Sentry en complément facultatif | |
| CI | GitHub Actions : lint, typecheck, tests, migrations sur base jetable, build web, build APK (Gradle) | Rien ne part sans tests verts |

## 4. Hébergement

- **VPS Hostinger KVM 2** (2 vCPU AMD EPYC, 8 Go RAM, 100 Go NVMe, 8 To de bande passante, sauvegardes hebdomadaires gratuites), payé jusqu'en 2028, **Coolify** (Traefik, SSL Let's Encrypt, variables d'environnement, déploiement à chaque push : `main` → production, `develop` → préproduction).
- Pare-feu : 22 (SSH par clé, fail2ban), 80, 443. **PostgreSQL n'a aucun port public.**
- Site public sur l'hébergement Hostinger, sans aucun secret de base.
- **Emplacement : Brésil** (latence < 220 ms vers l'Afrique centrale, contre > 500 ms depuis la France).
- Domaine : **`koeda.nerix.site` pour l'instant**, domaine définitif plus tard ; tous les liens et domaines viennent de variables d'environnement. Sous-domaines : `app.` (back-office, API), `admin.` (console), `rt.` (temps réel), `staging.` (préproduction), domaine nu (site public).
- Budget mémoire indicatif : Coolify 1,5 Go · PostgreSQL 2 Go · app 1 Go · admin 512 Mo · worker 512 Mo · realtime 256 Mo · préproduction 1 Go · marge.

## 5. Sécurité

- Zéro secret dans le code ; chaque application a ses propres variables, validées par Zod au démarrage (`lib/env.ts`), listées dans `.env.example`.
- Isolation multi-agence **dans la base** (RLS) **et** dans le code (`requireMembership()` fournit `agencyId` depuis la session, jamais depuis le client).
- Rôles Postgres au moindre privilège (voir `DATABASE.md`).
- Mots de passe : hachage géré par Better Auth (scrypt), paramètres vérifiés. Codes (livreur, e-mail) hachés, usage unique, durée courte, 5 essais.
- Rate limiting sur connexion, codes, collage, API publique ; Turnstile sur les formulaires publics.
- CSP et en-têtes de sécurité dans chaque `next.config.ts` ; tout nouveau domaine tiers y est ajouté.
- Webhooks : signature vérifiée, idempotence, journalisation.
- Appels console → app : signés HMAC (`INTERNAL_API_SECRET`, horodatage ≤ 5 min).
- Portail des affiliés : CORS limité au domaine du site public ; cookies `HttpOnly`, `Secure`, sur le domaine parent.
- Fichiers : type réel, taille, extension vérifiés ; URL signées.

## 6. Temps réel et notifications

Chemin d'un événement : action → transaction (donnée + ligne `outbox`) → worker → push FCM / Web Push / `NOTIFY` → realtime → écrans abonnés **de la même agence**. Les messages temps réel ne portent que l'identifiant et le nouveau statut ; le détail est relu par l'API (qui applique les permissions).

Objectifs : **< 250 ms** côté serveur pour la commande lancée et la mise à jour d'un statut chez l'agence (le délai de FCM / APNs n'est pas garanti, il est mesuré). Toujours la solution la plus simple, sans consommer de ressources inutilement : messages minimaux, aucune interrogation tant que le WebSocket fonctionne.

## 7. Hors ligne (app livreur)

- SQLite local : commandes en cours, 30 jours d'historique, file d'actions.
- Chaque action : `client_action_id` (UUID v7), heure réelle de l'action.
- Le serveur applique via la machine à états de `packages/core`, ignore les doublons, enregistre les conflits (`sync_conflicts`) ; une livraison déclarée avec encaissement l'emporte toujours.

## 8. Erreurs et journaux

- Erreurs classées : **attendue** (message à l'utilisateur), **externe** (nouvelle tentative avec délai croissant, puis alerte), **inattendue** (alerte immédiate).
- Format API unique : `{ code, message, ref }` ; jamais de pile d'appels côté client.
- Identifiant de requête propagé partout (API, worker, realtime, app livreur).
- Journaux structurés JSON (pino) sur la sortie standard, **conservés par Coolify avec rotation** (pas en base, pour ne pas charger le serveur) ; données personnelles masquées à l'écriture. En base : **seules les erreurs** (regroupées) et la santé des services.
- Erreurs regroupées par empreinte (`error_groups`), visibles et gérables dans la console.
- Aucun `catch` vide.

## 9. Pilotage depuis la console

Au lancement : santé des services, erreurs, maintenance, versions et mises à jour de l'app livreur, sessions. Après le pilote : temps de réponse, lecture des journaux, tâches planifiées (« Lancer maintenant »), files en échec (relancer / abandonner), fonctions activables (`feature_flags`), versions et mises à jour de l'app livreur, maintenance, sessions.

## 10. Performance (objectif : le plus rapide et le plus léger possible)

- Rendu serveur ou statique, JS client minimal par page, composants serveur par défaut.
- Requêtes sans N+1, index adaptés, pagination, debounce sur la recherche.
- Images WebP/AVIF, polices locales, compression, cache HTTP strict pour le privé.
- App livreur : pas de carte, pas d'image décorative, listes virtualisées ; démarrage 0,1 s visé (affichage immédiat des données locales), < 10 Mo, < 10 Mo de données par jour.
- Serveur : aucune génération de document, aucune tâche planifiée non essentielle ; archivage de 5 h = simple filtre de requête ; seules tâches de nuit : purge à 90 jours, agrégats, frais de stockage, rappels d'abonnement, contrôle KPay, sauvegardes.
- Mesurer avant et après chaque optimisation.

## 11. Tests

- Unitaires (`packages/core`) : statuts, calculs (section 9 du CDC), créneaux, analyseur WhatsApp (annexe C du CDC), facturation, parrainage, archivage.
- Intégration API sur base jetable.
- Bout en bout : coller → créer → affecter → lancer → livrée sur téléphone → versement → relevé → reversement.
- App livreur sur au moins 3 téléphones réels d'entrée de gamme (dont Android 8), en 3G simulée et hors ligne.

## 12. Journal des décisions

| Date | Décision | Raison |
|---|---|---|
| 17/11/2026 | VPS + Coolify au lieu de Neon + Vercel | Coût fixe déjà payé, serveur permanent (temps réel, files) |
| 17/11/2026 | Better Auth auto-hébergé | Open source, dans notre base, pas de dépendance externe |
| 17/11/2026 | Aucun SMS | Coût et délivrabilité ; codes par e-mail ou générés par l'agence |
| 19/11/2026 | App livreur en Capacitor | Légèreté, mises à jour sans store, son personnalisé possible |
| 19/11/2026 | Base privée, console sur le VPS | Jamais de base exposée à Internet |
| 19/11/2026 | Site public + portail affiliés sur Hostinger, application à part | Sécurité : aucun accès base depuis le site |
| 19/11/2026 | Code d'activation livreur : 10 minutes | Sécurité |
| 19/11/2026 | Afrique uniquement, fr + en | Marché cible |
| 19/11/2026 | Essai 14 jours | Décision commerciale |
| 20/11/2026 | Serveur allégé : documents générés dans le navigateur à la demande, jamais stockés ; pas d'automatisation inutile | VPS limité (2 vCPU) ; simplicité |
| 20/11/2026 | Fichiers dans Neon Object Storage, jamais sur le VPS | Préserver les ressources du VPS |
| 20/11/2026 | PostgreSQL 17 (et non 18, défaut de Coolify) | Version la plus éprouvée |
| 20/11/2026 | App livreur Android **et iOS** dès la V1 ; démarrage 0,1 s, < 10 Mo | Décision du porteur |
| 20/11/2026 | Mises à jour de l'app par mécanisme maison signé, sans service externe | Gratuit, sans dépendance, sûr |
| 20/11/2026 | Temps réel < 250 ms visé | Décision du porteur |
| 20/11/2026 | Police Geist Sans partout ; web en thème clair seulement pour l'instant | Décision du porteur |
| 20/11/2026 | Session de l'app livreur : plugin Bearer de Better Auth | Pas de guide Capacitor officiel |
| 20/11/2026 | Support : chat + FAQ seulement au lancement | Aller vite sur le marché |
| 20/11/2026 | VPS au Brésil | Latence < 220 ms contre > 500 ms depuis la France |
| 20/11/2026 | Journaux détaillés dans Coolify ; seules les erreurs en base | Alléger le serveur |
| 20/11/2026 | Console essentielle au lancement ; affiliation après le lancement | Aller vite sur le marché |
| 20/11/2026 | Messages plateforme : e-mail + app ; WhatsApp via `wa.me` | Gratuit, sans compte Meta |
| 20/11/2026 | Android : APK seul, pas de Google Play pour l'instant | Décision du porteur |
| 20/11/2026 | Domaine `koeda.nerix.site` pour l'instant | Domaine définitif plus tard |
| 20/11/2026 | Prototype phase 0 pendant les maquettes, en code jetable | Lever les risques tôt |
| 21/11/2026 | Back-office d'abord : socle local, puis lots 1 et 2 ; prototype P0 repoussé avant le lot 3 | Décision du porteur |
| 21/11/2026 | TypeScript 6.0 (pas 7) | typescript-eslint n'accepte pas encore la 7 |
| 21/11/2026 | Membres et permissions dans nos tables (`app.members`, `app.role_templates`), pas le plugin Organization | Permissions cochées par utilisateur (CDC 5.2) et même RLS que le reste |
| 21/11/2026 | Codes e-mail : plugin Email OTP (6 chiffres, 10 min, 5 essais, stockés hachés) ; en local, code écrit dans le terminal ; SendPulse dès les clés fournies | Pas de compte SendPulse pour l'instant |
| 21/11/2026 | Blocage 5 échecs / 15 min par compte et par IP dans `auth.login_failures` (hooks Better Auth) ; IP lue dans `X-Real-Ip` posé par Traefik | Pas de Redis ; `X-Forwarded-For` falsifiable |
| 21/11/2026 | Turnstile désactivé avec les clés de test (local), clés de test interdites en production (validation de `env.ts`) | Cloudflare injoignable depuis certains postes de développement |
| 21/11/2026 | Google et Apple : boutons affichés seulement si leurs clés existent ; secret Apple signé avec `node:crypto` | Clés à créer par le porteur ; pas de dépendance `jose` |
| 21/11/2026 | i18n : next-intl sans préfixe de langue dans l'URL (cookie `NEXT_LOCALE`, sinon langue du navigateur) | Une seule URL par écran |
| 21/11/2026 | Adresse en attente de vérification gardée dans `sessionStorage`, jamais dans l'URL | Historique et journaux |
| 21/11/2026 | Menu du back-office : seules les entrées des modules livrés ; chaque lot ajoute les siennes | Décision du porteur, aucun faux écran |
| 21/11/2026 | Logo de l'agence masqué jusqu'à l'accès à Neon Object Storage ; logo par défaut = préfixe de commande | Décision du porteur |
| 21/11/2026 | Villes : `ref.cities` (capitales des 54 pays + grandes villes du Cameroun) ; une ville tapée reste sur l'agence, la console voit celles hors liste | Décision du porteur |
| 21/11/2026 | Préfixe de commande proposé : premier mot du nom, 4 caractères au plus (`orderPrefix`, packages/core) | Décision du porteur |
| 21/11/2026 | Onboarding du lot 1 en 3 étapes (agence, questionnaire, notifications), sans bouton « Retour » : agence et réponses sont enregistrées à chaque étape et non modifiables ici ; Livreurs, Partenaires, Première commande s'ajoutent aux lots 2 et 3 | Rien d'à moitié fait |
| 21/11/2026 | V1 : un utilisateur appartient à une seule agence (index unique `members.user_id`) | Simplicité, rejeu de la création sans doublon |
| 21/11/2026 | RLS : `app.actor_id` (utilisateur de la session) permet de retrouver sa propre adhésion avant de connaître l'agence ; helper `withRls` (packages/db) | L'agence vient toujours de la session |
| 21/11/2026 | CSRF de l'API maison : en-tête `Origin` obligatoire et égal à `BETTER_AUTH_URL` pour toute écriture | Cookies `SameSite=Lax` ne suffisent pas seuls |
| 21/11/2026 | Préférence « son des nouvelles commandes » gardée dans le navigateur (`localStorage`) | Réglage propre à chaque poste |
| 21/11/2026 | Ajout d'un employé par lien d'invitation (7 jours, usage unique, empreinte SHA-256 seule en base) ; le lien est aussi montré une fois au propriétaire pour WhatsApp ; l'employé choisit son mot de passe et accepte les conditions | Décision du porteur ; le lien prouve l'adresse e-mail |
| 21/11/2026 | Pas de limite d'utilisateurs par formule avant le lot 8 | Décision du porteur, pilote gratuit |
| 21/11/2026 | Sessions sans « ville approximative » pour l'instant (en-tête Cloudflare au déploiement si le site passe derrière Cloudflare) | Décision du porteur, aucun service tiers |
| 21/11/2026 | Les 5 rôles modèles du cahier sont fixes, dans le code (`BUILTIN_TEMPLATES`) ; l'agence crée, renomme et supprime les siens (`app.role_templates`) | Décision du porteur |
| 21/11/2026 | Anti-élévation : un non-propriétaire ne peut accorder que les permissions qu'il possède, ni modifier les siennes ; le propriétaire ne peut être ni retiré ni restreint (RLS + API) | Sécurité des permissions |
| 21/11/2026 | Retirer un employé supprime son adhésion et ses sessions ; son compte reste (il pourra créer sa propre agence) | Historique conservé, V1 une agence par personne |
| 21/11/2026 | Paramètres du lot 1 : Sessions et appareils, Mon compte ; photo de profil et liaison Google/Apple attendent le stockage et les clés | Rien d'à moitié fait |
| 21/11/2026 | Lot 2 découpé en 2a (partenaires, livreurs, zones, motifs), 2b (analyseur, nouvelle commande), 2c (pipeline), 2d (archives, recherche, rappels, liste noire) | Validation par partie |
| 21/11/2026 | Fiche livreur minimale au lot 2 (nom, téléphone, en attente / suspendu / supprimé) ; code d'activation et app au lot 3 | Décision du porteur : affecter et lancer dès le lot 2 |
| 21/11/2026 | Produits d'une commande en texte libre au lot 2 ; catalogue avec le stock au lot 6 | Décision du porteur |
| 21/11/2026 | Opérateurs Mobile Money = catalogue KPay (`ref.mobile_money_operators`, 23 opérateurs, 12 pays) ; libellé libre pour un pays non couvert ; aucun opérateur présélectionné | Décision du porteur ; une erreur d'opérateur enverrait l'argent au mauvais endroit |
| 21/11/2026 | Pas de rafraîchissement automatique du pipeline avant le temps réel du lot 3 | Décision du porteur |
| 21/11/2026 | Stock et frais de stockage absents de la fiche partenaire jusqu'aux lots 4 et 6 | Rien d'à moitié fait |
| 21/11/2026 | Motifs par défaut créés dans chaque agence (clé traduite, renommables, masquables, jamais supprimés) ; « Autre » toujours proposé à part | CDC 8.1.2 |
| 21/11/2026 | Reconnaissance des quartiers maison (`matchPlace`, packages/core) : exact, début de nom, faute de frappe | Sans dépendance |
| 21/11/2026 | Analyseur WhatsApp maison (`parseWhatsApp`, packages/core), dans le navigateur ; une étiquette répétée ou deux lignes vides ouvrent la fiche suivante ; les 8 cas de l'annexe C sont des tests obligatoires | CDC 8.3.2, sans dépendance |
| 21/11/2026 | Numéro de commande : compteur par agence (`app.order_counters`) incrémenté dans la transaction de création, donc sans trou ni doublon | CDC 8.3.1 |
| 21/11/2026 | Idempotence de la création : `client_request_id` unique par agence ; un rejeu ou un double envoi simultané renvoie la même commande | CLAUDE.md, fiabilité |
| 21/11/2026 | « À affecter » / « Prête à lancer » déduits du livreur (pas de colonne `pending_stage`) | Une seule source de vérité |
| 21/11/2026 | Historique `app.order_events` en ajout seulement : droits SELECT/INSERT + déclencheur qui refuse UPDATE et DELETE | docs/DATABASE.md § 1 |
| 21/11/2026 | Doublon probable (même téléphone, partenaire, montant en 24 h) et montant inhabituel (< 100 ou > 5 000 000) : confirmation explicite, contrôlée côté serveur | CDC 8.3.1 |
| 21/11/2026 | Liste noire des clients consultée à la création à partir de la partie 2d (table `customer_flags`) | Découpage du lot 2 |
| 21/11/2026 | Onboarding : étape « Première commande » (A-10) avec l'exemple du cahier ; l'étape « Vos livreurs » viendra au lot 3 | Rien d'à moitié fait |
| 21/11/2026 | Pipeline (A-13) chargé en une transaction : en attente et en cours quel que soit leur âge, terminées depuis le dernier 5 h (heure de l'agence), reportées sur 7 jours ; recherche, filtres et tri dans le navigateur. Pas de mise à jour automatique avant le temps réel (lot 3) : actualisation après chaque action | Choix du porteur ; serveur léger |
| 21/11/2026 | Transitions dans `packages/core` (`transition`) et une seule route `POST /api/orders/actions` : verrou des lignes (`FOR UPDATE`), statut de départ contrôlé, historique écrit dans la même transaction ; rejouer une action déjà faite ne change rien ; seul « Lancer » accepte plusieurs commandes | CDC 8.3.5, idempotence |
| 21/11/2026 | Nouveau droit `orders.correct` (« Corriger le statut », entre statuts terminés, texte obligatoire), absent de tous les rôles modèles : accordé un par un | CDC 8.3.3, choix du porteur |
| 21/11/2026 | Modifier une commande (en attente ou en cours) : même formulaire que A-15 ; un événement `edited` par champ changé, valeurs tracées sauf lieu, téléphone et note (données personnelles purgées à 90 jours) | CDC 8.3.5 |
| 21/11/2026 | Seuil d'alerte du minuteur fixe à 30 min ; réglage par agence avec l'écran des paramètres de l'agence | Choix du porteur |
| 21/11/2026 | Lancer, en V1 avant le lot 3, ne fait que changer le statut ; l'envoi au téléphone, le son des nouvelles commandes et le point vert « vu dans l'app » arrivent avec l'app livreur | Découpage du lot 2 |
| 21/11/2026 | Archives (A-18) dans le menu Commandes, comme la maquette validée : recherche et filtres en base (période 7/30/90 jours), 200 lignes par page ; export CSV produit dans le navigateur (point-virgule, BOM, cellules commençant par = + - @ neutralisées), jamais stocké | Choix du porteur ; les archives grossissent |
| 21/11/2026 | Rappels en base (`app.reminders`, RLS par agence et par utilisateur) ; l'alerte (son, bandeau, notification si l'onglet est caché) est programmée dans le navigateur, aucune tâche serveur ; 50 rappels actifs au plus par utilisateur, échéance dans les 24 h | Choix du porteur, CDC 8.3.8 |
| 21/11/2026 | Liste noire `app.customer_flags` clée par téléphone (pas encore de table `customers`) ; avertissement avec l'historique à la création et à la modification si le numéro change (409 `flagged`, confirmation « Créer quand même »), jamais bloquant ; signaler et retirer exigent `orders.edit` ; Paramètres › Clients signalés | Choix du porteur (sans maquette), CDC 8.3.1 |
| 21/11/2026 | Classement des partenaires (A-19) : livrées, taux de livraison, taux d'échec, frais générés sur 30 jours, réservés au droit `partners.stats` ; alerte au-delà de 8 % d'échecs avec au moins 10 commandes lancées ; solde au lot 4 | CDC 8.2.2 |
| 21/11/2026 | Recherche globale ⌘K reportée : la recherche du pipeline et celle des archives couvrent le CDC 8.3.7 | Choix du porteur |
| 21/11/2026 | Ordre de travail : tout le back-office d'abord, puis l'APK Android ; iOS seulement si le marché le demande ; FCM traité avec l'app | Choix du porteur |
| 21/11/2026 | Temps réel du back-office en **SSE** dans `apps/app` (`GET /api/events`, `hono/streaming`), alimenté par `LISTEN/NOTIFY` (`pg_notify` dans la transaction, donc envoyé au COMMIT) ; une connexion d'écoute par processus ; messages minimaux (identifiant, numéro, statut, type d'événement, auteur), filtrés par l'agence de la session. Remplace le service `apps/realtime` en WebSocket prévu plus haut et la règle « actualisation après chaque action » de la partie 2c | Choix du porteur : aucune dépendance ni processus en plus |
| 21/11/2026 | Son des nouvelles commandes créées par un autre utilisateur, généré dans le navigateur (aucun fichier) ; bouton « Sons activés » (préférence locale) ; bandeau « Connexion perdue » après 5 s de coupure | A-13 |
| 21/11/2026 | Code d'activation livreur : 6 chiffres, HMAC-SHA256 (clé `BETTER_AUTH_SECRET`, liée au livreur), 10 min, usage unique, un nouveau code remplace l'ancien (`replaced_at`) ; affiché une fois, partage WhatsApp vers le livreur ; « Partager l'application » viendra avec l'APK et le site public | CDC 7.4, choix du porteur |
| 21/11/2026 | Argent : collecté, frais et nets **calculés** depuis les commandes terminées (formules de `packages/core/src/ledger.ts`, testées sur l'exemple du CDC § 9 : 26 800 / 20 300 / 6 500 / 4 500) ; seuls les **mouvements** sont enregistrés, en ajout seulement (versements, reversements, paiements reçus, colis rendus ; déclencheur de refus) ; une erreur se corrige par une écriture inverse (`reverses`). Pas de grand livre `ledger_entries` | Choix du porteur : une seule source de vérité, une correction de statut reste juste |
| 21/11/2026 | Journée de caisse et de relevé : de 5 h à 5 h, heure de l'agence | Choix du porteur |
| 21/11/2026 | PDF (relevés, reçus) : jsPDF 4.2.1 + jspdf-autotable 5.0.9 (MIT), chargés seulement au clic ; date de création et identifiant fixés : même données, même fichier (vérifié octet par octet) ; police Helvetica du PDF (Geist non embarquée) | Choix du porteur |
| 21/11/2026 | Relevé : numéro, jour et totaux enregistrés au premier envoi (partage, PDF, impression) ; un nouvel envoi le même jour garde le numéro. Reçus numérotés par agence (`money_counters`). Rappel des relevés à 20 h (fixe en V1) | CDC 8.7.2 |
| 21/11/2026 | Écart de caisse : la décision (à récupérer / perte, droit `cash.gap`) s'ajoute une seule fois (déclencheur) ; une perte réduit le reste dû et la marge | CDC 8.6 |
| 21/11/2026 | Capture d'écran d'un reversement masquée jusqu'au branchement de Neon Object Storage ; la référence de transaction suffit d'ici là | Choix du porteur |
| 21/11/2026 | `PUBLIC_SITE_URL` (facultative) : lien porté par le mot « Koeda » des documents ; sans elle, le mot reste sans lien | CLAUDE.md, « Documents » |
| 21/11/2026 | Bandeaux d'alerte à un seul geste (`AlertBar`, modèle du porteur) : « Notifications désactivées » + bouton « Activer » qui ouvre directement la demande du navigateur ; l'explication manuelle n'apparaît que si le navigateur a déjà bloqué | Consigne du porteur |
| 21/11/2026 | Stock : quantités = somme des mouvements (`stock_movements`, effets `depot_delta` / `driver_delta`, en ajout seulement) ; mouvements automatiques au lancement (sortie), à la livraison, au colis rendu, au retour client, et inverses à une correction de statut ; disponible = dépôt − commandes en attente | CDC 8.8 |
| 21/11/2026 | Partenaire avec stock : produit choisi dans son catalogue (rapproché du collage WhatsApp), commande bloquée si le stock disponible manque (verrou des produits dans la transaction) ; produits d'une commande lancée non modifiables | Choix du porteur |
| 21/11/2026 | Frais de stockage : historique des tarifs (`storage_fees`, en ajout seulement) ; un frais par mois à la date anniversaire, au tarif alors en vigueur, compté à la volée dans le solde et le relevé du jour (aucune tâche) | Choix du porteur |
| 21/11/2026 | Inventaire du jour : produits qui ont bougé aujourd'hui ou ont eu un écart sous 7 jours, non encore recomptés ; écart = ajustement avec motif obligatoire, refusé si le stock a bougé pendant le comptage ; photo des produits masquée jusqu'à Neon | CDC 8.8.5 |
| 21/11/2026 | Bandeau d'alerte (`AlertBar`) aux jetons du système (DESIGN.md § 5.12) : notifications désactivées en bleu doux (`info`), bandeau fin sur une ligne, bouton `btn-primary btn-sm` ; jeton `--radius-full` ajouté à `tokens.css` | Consigne du porteur |
| 21/11/2026 | Statistiques (A-44) calculées à la demande sur les commandes (leurs lignes d'argent sont gardées après 90 jours) : pas de tables `stats_daily_*` ni de tâche de nuit ; « quartiers qui posent problème » limités aux 90 derniers jours ; graphique en SVG dessiné dans le navigateur, sans bibliothèque | Choix du porteur |
| 21/11/2026 | Purge à 90 jours reportée à la mise en production (worker du lot 5), après confirmation de la conservation OHADA | Choix du porteur |
| 21/11/2026 | Journal d'activité (A-46) assemblé à la lecture depuis les historiques existants (commandes, argent, stock) + `activity_log` en ajout seulement pour le reste (équipe, permissions, sessions, connexions, livreurs, partenaires, RH) ; filtres, recherche et pages côté serveur | Choix du porteur |
| 21/11/2026 | RH (CDC § 8.20) : fiches employés, primes en ajout seulement (correction par prime inverse), commission fixe par livraison réussie (désactivée par défaut), paie du mois calculée à la demande, « payé » fige le net ; nouveaux droits `settings.hr` et `settings.journal` (propriétaire par défaut) ; Pilotage › Équipe et RH avec sous-menu | CDC 8.20 |
| 21/11/2026 | `formatMoney` n'affiche jamais « -0 » (zéro négatif d'une soustraction) | Correction |
| 21/11/2026 | Abonnement (lot 8) : statut calculé par dates à chaque requête (essai, actif, grâce, bloqué ; rappels J-7 / J-14 / J0 en bandeau), aucune tâche planifiée ; à J+7 interfaces floutées et écritures refusées par l'API (402) sauf `/api/billing` ; e-mails de rappel et contrôle KPay de nuit avec le worker | Choix du porteur |
| 21/11/2026 | KPay : montant recalculé par le serveur, `externalId` = identifiant du paiement ; statut appliqué seulement après relecture `GET /payments/:id` (webhook signé `X-KPAY-Signature` vérifié sur le corps brut, ou relecture toutes les 5 s pendant l'attente) ; paiement verrouillé, état final une seule fois ; sans les trois clés, paiement indisponible (jamais simulé) ; clés de test refusées en production | CDC 8.15.7 |
| 21/11/2026 | Prix en FCFA uniquement (`ref.plan_prices`, historisé) ; hors zone XAF/XOF : carte KPay, conversion faite par KPay au paiement ; Mobile Money proposé selon le pays (CM, CI, SN, BJ, CG) | Choix du porteur |
| 21/11/2026 | Factures : numérotation continue par année (`invoice_counters`, verrou de ligne), instantané immuable, conservées après suppression de l'agence ; PDF produit dans le navigateur | CDC 8.15 |
| 21/11/2026 | Limites de formule (livreurs, utilisateurs + invitations en attente) vérifiées à la création ; formule inférieure à l'échéance sans suspension forcée (shortcut : le choix de qui suspendre viendra avec la console) | CDC 8.15.5 |
| 21/11/2026 | Parrainage : lien `/signup?ref=CODE` (cookie 60 jours), +7 jours d'essai à la filleule, +14 jours à la marraine au premier paiement confirmé, plafond 365 jours par an ; auto-parrainage refusé (même e-mail, téléphone ou WhatsApp) ; console d'administration reportée au lot 5 | CDC 8.16 |
| 21/11/2026 | Espace partenaire (lot 9) dans `apps/app` sous `/p` (même Better Auth) ; chaque requête partenaire fixe `app.partner_id` : politique RLS restrictive sur toutes les tables de l'agence (ses lignes seulement, livreurs de ses commandes, réglages communs ; tout le reste refusé) ; un compte relié à plusieurs agences choisit l'agence (cookie vérifié par le serveur) | Choix du porteur |
| 21/11/2026 | Accès partenaire : invitation depuis la fiche (lien à usage unique, 7 jours, envoyé par WhatsApp ou copié) qui vaut confirmation du rattachement ; création du compte avec e-mail vérifié par code ; connexion par e-mail ou numéro WhatsApp (compte retrouvé côté serveur, même protection que la connexion) ; limite de 3 partenaires connectés en Essentiel | Choix du porteur |
| 21/11/2026 | Commande envoyée par le partenaire : « À affecter », son côté agence, frais de la zone du lieu (0 si lieu inconnu, à compléter par l'agence) ; frais visibles par le partenaire seulement une fois la commande terminée ; temps réel SSE filtré par partenaire ; espace installable (manifeste, sans service worker ni cache de données) ; Web Push avec le lot 5 | CDC 8.9 |
| 22/11/2026 | Console (lot 5a) : `apps/admin` (Next.js, port 3001), comptes dans le schéma `admin` (Better Auth dédié, secret et cookie propres, pas d'inscription), code e-mail à chaque connexion (10 min, 5 essais), rôles super admin / support ; écritures par actions serveur, journalisées (`admin.audit_log`, ajout seulement), idempotentes | CDC 8.17.2 |
| 22/11/2026 | Rôle `koeda_admin_ops` : lecture des agences par politiques dédiées (colonnes des commandes sans téléphone, lieu ni note des clients finaux), écriture limitée à l'essai et aux jours offerts, aux tarifs (nouveau prix historisé) et au schéma `ops` ; aucun droit d'écriture sur paiements, factures, commandes (garde-fous dans `85_admin.sql`) | DATABASE.md § 4 |
| 22/11/2026 | Schéma `ops` (lu par l'application) : suspension d'agence (plus aucune écriture, écran dédié), maintenance plateforme ou paiements (503, message fr/en relu toutes les 15 s), erreurs serveur regroupées par empreinte avec code `KOE-…` renvoyé à l'utilisateur | CDC 8.17.11, 8.17.12 |
| 22/11/2026 | Support (lot 5b) : un fil par agence (nouvelle conversation si la précédente est résolue), statuts ouverte / en attente / résolue ; bouton Support toujours visible, joignable même agence suspendue ou bloquée ; FAQ (`ops.faq_entries`, fr/en) suggérée pendant la frappe dans le navigateur ; réponse de la console poussée en direct par le canal `koeda_events` ; boîte de réception relue toutes les 20 s ; messages en ajout seulement, envoi rejouable sans doublon | CDC 8.14 |
| 22/11/2026 | Support en texte seulement : pièces jointes (images, PDF, captures) dès que le bucket Neon Object Storage et ses clés sont fournis ; WhatsApp lors d'une réponse : bouton wa.me dans la console (pas d'API WhatsApp) | Choix du porteur |
| 22/11/2026 | Notifications (lot 5c) : `app.notifications` (une ligne par destinataire, type + données traduits à l'affichage, lien interne seulement), effacées après 30 jours à la lecture (aucune tâche) ; créées pour une commande de partenaire (membres qui voient les commandes), un écart de caisse (droit « écart »), un paiement d'abonnement (propriétaire), une réponse du support (auteur) ; préférences par utilisateur (A-47) | CDC 8.11 |
| 22/11/2026 | Web Push : dépendance `web-push` 3.6.7 (accord du porteur), clés VAPID dans l'environnement ; service worker `/sw.js` sans cache ni gestion réseau ; envoi après validation sans ralentir la réponse, abonnements expirés supprimés ; seule la commande d'un partenaire part en push pour l'instant (rappels et e-mails avec le worker et SendPulse) | Choix du porteur |
| 22/11/2026 | Reportés : suppression définitive (avec le worker de nuit), contrôle KPay de nuit et « Vérifier maintenant », invitation d'administrateurs par e-mail (script `admin:create` en attendant), santé du VPS et sauvegardes (mise en production), comptes (C-11) ; centre de notifications + Web Push (5c) | Choix du porteur |
| 22/11/2026 | App livreur : Vite + React + Capacitor 8 ; copie locale et file d'actions dans IndexedDB (pas de plugin SQLite) ; jeton Bearer maison (empreinte en base), pas le plugin Better Auth | Moins de dépendances ; hors ligne suffisant pour 30 jours de commandes |
| 22/11/2026 | Temps réel livreur en SSE (`/api/driver/events`), sonnerie WebAudio ; push FCM quand le porteur fournira `google-services.json` | Même hub que le back-office |
| 22/11/2026 | Action hors ligne : son identifiant devient celui de l'événement de commande (idempotence) ; heure bornée entre le lancement et maintenant | Renvoi sans double effet |
| 22/11/2026 | Un seul téléphone par livreur : l'activation révoque les autres sessions ; la suspension ferme l'accès | Pas d'écran de révocation séparé |
| 22/11/2026 | App livreur : 5 codes faux → numéro bloqué 15 min (même garde que la connexion, clé `phone:`, sans clé IP) ; filet de sécurité toutes les 30 s au premier plan (CDC § 7.4, § 11.6) | Conformité CDC |
| 22/11/2026 | Versements numérotés (« Reçu de versement n° », D-15) | Décision du porteur |
| 22/11/2026 | Styles de l'app livreur régénérés depuis la maquette en gardant les blocs « petits écrans » (`@container` 370 px → `@media`) ; revue par mesure (position, taille, police) écran par écran contre la maquette | Fidélité au pixel |
| 23/11/2026 | Bandeau de notifications (CDC § 7.8) : croix de fermeture ajoutée, accepter/refuser/fermer masquent le bandeau de la même façon (remplace le bandeau permanent) | Décision du porteur |
| 23/11/2026 | Icône de la cloche de notifications : `BellRing` au lieu de `Notification03` (DESIGN.md § icônes), partout où elle apparaît | Pas assez illustrative, décision du porteur |
| 23/11/2026 | En-têtes de sécurité HTTP (CSP, X-Frame-Options, HSTS, Referrer-Policy, Permissions-Policy) ajoutés dans `apps/app` et `apps/admin` | `SECURITY_AUDIT.md` § S1 |
| 23/11/2026 | `drizzle-kit` reste en 0.31.11 : la version 1.0 (rc) qui corrige la faille `esbuild` casse `drizzle-kit generate` (`ERR_PACKAGE_PATH_NOT_EXPORTED`), essai annulé | `SECURITY_AUDIT.md` § S2 |
| 23/11/2026 | Bouton désactivé (`.btn:disabled`) : opacité remise à 45 % (DESIGN.md § 4.4), elle était à 85 % — « Créer et lancer » sans livreur semblait actif alors qu'il était désactivé | Bug UX confirmé en test réel |
| 23/11/2026 | « Nouvelle commande » n'est plus un lien de navigation permanent ni une fonctionnalité isolée : retiré du menu latéral (absent de la maquette A-13), une croix et un bouton Annuler en haut/en bas de la page ramènent au pipeline ou au tableau de bord (`router.back()`) | Conformité maquette, retour du porteur |
| 23/11/2026 | Bouton « Sons activés » retiré de la barre du haut (jugé inutile) ; le son des nouvelles commandes reste toujours actif, le réglage de préférence (`koeda.sound`) est retiré | Décision du porteur |
| 23/11/2026 | Notices et bannières de formulaire (`Banner`) : disparaissent seules après 2 s et portent une croix de fermeture, sauf les avertissements qui demandent une action (doublon, client en liste noire, stock insuffisant — `sticky`), qui restent affichés | Décision du porteur, appliqué aux 11 écrans qui utilisent `Banner` |
| 23/11/2026 | Confirmations « Marquer en échec » et « Annuler la commande » (A-17) : icône d'alerte dans un halo rouge, titre et texte centrés, bouton « Annuler » au lieu de « Retour » (maquette 19, confirmation destructive) | Conformité maquette |
| 23/11/2026 | `agencies` : 5 colonnes ajoutées (plage d'heures de livraison, heure de rappel du relevé du soir, seuil d'alerte commande en attente, son des nouvelles commandes), toutes avec des valeurs par défaut et des contraintes `CHECK` ; migration purement additive, validée par QCM avant écriture (CLAUDE.md, opération critique) | `Paramètres · Général` (A-30), `DATABASE.md` § agencies |
| 23/11/2026 | `Paramètres · Général` et son lien de menu réservés aux propriétaires (`m.member.isOwner`) : aucune permission `settings.general` n'existe dans `packages/core/src/permissions.ts`, pas ajoutée sans vérifier d'abord si le CDC en définit une | À confirmer avec le porteur si un niveau plus fin est nécessaire |
| 23/11/2026 | Liaison de compte Google/Apple ajoutée dans Mon compte (A-48) via les méthodes natives de Better Auth (`linkSocial`/`unlinkAccount`, déjà configurées) ; les lignes restent masquées si `GOOGLE_CLIENT_ID`/`APPLE_CLIENT_ID` ne sont pas renseignés | Non testé en local (pas d'identifiants OAuth) |
| 23/11/2026 | Changement de photo de profil (maquette A-48) non construit : aucun stockage de fichiers n'est branché dans le code (`Neon Object Storage`) | Hors périmètre de ce lot, à cadrer séparément |
| 23/11/2026 | Sélecteur de langue retiré de la barre du haut du back-office authentifié (desktop) ; l'icône de support prend sa place. Conservé sur les pages de connexion/inscription et dans la barre mobile. Réglage repris, au même endroit (cookie `NEXT_LOCALE`), dans `Paramètres · Général` | Décision du porteur |
| 28/11/2026 | Frais payés à l'agence de voyage indépendants des frais facturés : contrainte `orders_amounts` assouplie (migration `0020`, `shipment_cost >= 0`) et contrôle d'API retiré ; la marge d'une commande peut être négative | Demande du porteur : ces frais ne sont pas corrélés à ce que facture l'agence |
| 28/11/2026 | Temps réel gardé en flux serveur (SSE sur PostgreSQL `LISTEN/NOTIFY`) plutôt que WebSocket ; les webhooks restent réservés à KPay | Même effet (le serveur prévient, personne n'interroge), aucune dépendance ni service en plus sur le VPS de 2 vCPU ; choix du porteur |
| 28/11/2026 | « Créer et lancer » écrit la sortie de stock comme un lancement depuis le pipeline (`stockOnTransition`) ; 5 commandes de test sans sortie rattrapées par ajout de mouvements | Bug : « Chez les livreurs » devenait négatif après livraison |
| 28/11/2026 | Duplication d'une commande reportée : événement `relaunched` sur l'originale (`order_events`), qui quitte alors « Reportées récemment » ; aucune migration | Demande du porteur |
| 28/11/2026 | Notification `order_created` (cloche + Web Push) aux autres membres qui voient les commandes ; préférence partagée avec « Nouvelle commande » (`partner_order`) | Demande du porteur ; complète CDC § 8.11.1 |
| 28/11/2026 | `allowedDevOrigins: ['127.0.0.1', '::1']` dans `apps/app` et `apps/admin` (développement seulement) | Si `localhost:3000` est pris par un autre serveur, la page reste utilisable par l'adresse IP (sinon Next 16 bloque son client de développement : boutons inertes) |
| 29/11/2026 | App livreur refaite d'après les maquettes D-00 à D-15 validées : styles repris du générateur dans `apps/driver/src/v2.css` (l'ancien `maquette.css` est retiré), icônes Hugeicons identiques à la maquette, boutons rayon 12, barre de navigation d'origine (pilule noire), thème clair par défaut | Validation du porteur (29/11) |
| 29/11/2026 | Support ouvert aux partenaires (`/api/p/support`) et aux livreurs (`/api/driver/support`) : chacun sa conversation avec l'équipe Koeda, rattachée à l'agence (migration `0022`, `support_conversations.partner_id` / `driver_id`) ; portée partenaire RLS étendue au support ; la console affiche l'auteur | Demande du porteur (29/11) |
| 29/11/2026 | Console refaite d'après les maquettes C-01 à C-35 : coque (icônes de la maquette, période, cloche d'alertes, tiroir mobile), listes déroulantes `.pop`, fenêtres `.cdlg` ; pages Comptes, Contrôle KPay, Suppressions, Analytique, Centre d'alertes, Retours d'onboarding, Pilotage technique, Journaux, Affiliation | Demande du porteur (29/11) |
| 29/11/2026 | Suppression définitive (C-22) : table `admin.deletion_requests` (migration `0023`), motif + nom tapé + code e-mail, agence suspendue dès la demande, 7 jours annulables ; l'effacement sera exécuté par le worker | Validé par le porteur (« exécution plus tard ») |
| 29/11/2026 | Maintenance par partie : `platform`, `payments`, `backoffice`, `partner`, `driver` (migration `0024`), blocage des écritures par `partOf()` dans `apps/app/lib/ops.ts` ; l'app livreur garde ses actions en file | Validé par le porteur (« services seulement ») |
| 29/11/2026 | Centre d'alertes : `ops.announcements` et `app.announcement_events` (migration `0025`, `manual/84_announcements.sql`), fenêtre unique à l'ouverture du back-office, vues / clics / fermetures ; push, image et WhatsApp non branchés | Demande du porteur (construire tout) |
| 29/11/2026 | Erreurs : paramètres SQL masqués à l'enregistrement (`reportError`) et à l'affichage ; droits console : suppression de sessions (`auth.session`), fermeture et lecture des sessions livreur | Faille constatée (jetons push dans les messages d'erreur) ; droits validés par le porteur |
| 30/11/2026 | Paiements : SasPay en relais de KPay (`apps/app/lib/saspay.ts`, `payment-router.ts`). KPay d'abord dans ses 12 pays ; SasPay (page hébergée, le client y choisit opérateur ou carte) hors de ces pays, sur panne KPay (serveur, délai, réseau, 429 ; jamais sur un numéro refusé) et pendant 10 min après 3 pannes en 5 min (`ops.payment_routing.kpay_down_until`). Mode forcé dans la console (Contrôle des paiements, `/billing/control`). E-mail client fixe `SASPAY_CUSTOMER_EMAIL`. Webhook `/api/saspay/webhook` (horodatage ±300 s, HMAC de `timestamp.corps`), paiement retrouvé par `metadata.payment_id` puis statut relu. Migrations `0026` (colonne `provider`, moyen `checkout`, `ops.payment_routing`) et `0027` (paiements conservés après suppression d'agence) | Validé par le porteur (page SasPay, bascule auto + réglage console, adresse fixe) |
| 30/11/2026 | Worker `apps/worker` (pg-boss 12.38.2, rôle `koeda_worker`, `manual/83_worker.sql`) : relecture des paiements en attente toutes les 2 min via `POST /api/internal/payments/:id/recheck` (secret `WORKER_SECRET`), suppressions d'agence échues chaque nuit à 3 h par `admin.execute_deletion()` (SECURITY DEFINER, cascade, comptes des membres supprimés, paiements et factures gardés). Demandes de la console par `NOTIFY koeda_jobs` (« Vérifier maintenant », « Relire », « Lancer », « Tout abandonner ») ; état lu dans `pgboss` (C-34) | Validé par le porteur (worker + pg-boss) |
| 30/11/2026 | Console : éditeur de versions du questionnaire (C-26, l'ancienne version est désactivée, jamais modifiée), facture PDF dans l'onglet Paiements d'une agence (générateur PDF déplacé dans `@koeda/ui/pdf`), webhooks refusés comptés dans le suivi des erreurs ; textes de paiement neutres côté agence (aucun nom de prestataire) | Consigne du porteur |
| 30/11/2026 | Espace partenaire au pixel près (P-01 à P-09) : connexion sur fond pointillé sans illustration (P-02), nouvelle commande avec quantité à boutons, puces d'heure et récapitulatif (P-04), détail d'une commande en tiroir au-dessus de la liste (P-05), relevé passé en aperçu de document avec « Signaler une ligne » (P-07), stock et bons de réception en PDF (P-08), signalement à puces (P-09) | Consigne du porteur |
| 30/11/2026 | Boutons « Retour » des sous-pages (back-office, espace partenaire, console) : un seul composant par coque, qui remonte l'adresse jusqu'à la page parente existante (hiérarchie, pas l'historique du navigateur) | Consigne du porteur |
| 30/11/2026 | Monitoring réel (C-18, C-34, C-35) : le worker teste chaque service chaque minute (`ops.health_checks`, cumul par jour) et relève la charge du serveur (`ops.host_metrics`) ; l'API cumule la durée de ses routes en histogramme par heure (`ops.route_stats`, médiane et 95e centile) et journalise écritures, lenteurs (> 2 s) et erreurs par lots de 10 s (`ops.app_logs`) ; tout est purgé à 30 jours (migrations `0028`, `0029`). Un service non branché s'affiche « non mesuré », jamais inventé | Validé par le porteur (vraie mesure + démo locale) |
| 30/11/2026 | `npm run db:demo` (`packages/db/dev/demo.sql`) : données fictives locales (12 agences, paiements, commandes, support, mesures, journaux), rejouables, refusées hors du conteneur local ; la production part d'une base vide | Validé par le porteur |
| 30/11/2026 | Déploiement : VPS Ubuntu 24.04 vierge préparé par `deploy/server-setup.sh` (SSH par clé, UFW, filtrage DOCKER-USER : web depuis Cloudflare seulement, tableau de bord Coolify depuis l'IP de l'administrateur, fail2ban, mises à jour auto, échange 2 Go), Coolify, `Dockerfile` multi-cibles (turbo prune, installation sans scripts, utilisateur non root), pile `docker-compose.coolify.yml` avec service `migrate` unique détenteur du super-utilisateur PostgreSQL (`packages/db/src/bootstrap.ts`) ; domaines `app.koeda.nerix.site`, `admin.koeda.nerix.site` ; procédure dans `docs/DEPLOIEMENT.md` | Validé par le porteur |
