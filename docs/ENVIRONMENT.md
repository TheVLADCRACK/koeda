# ENVIRONMENT.md

Inventaire des variables d'environnement réellement utilisées. Source : `.env.example`, `apps/app/lib/env.ts`, `apps/admin/lib/env.ts`, `docker-compose.yml`, `packages/db/dev/init-roles.sh`, `packages/db/src/migrate.ts`, `apps/driver`. Aucune valeur réelle ici — voir `.env.example` pour le modèle.

| Variable | Application | Fichier qui la consomme | Rôle | Obligatoire | Environnement | Partage |
|---|---|---|---|---|---|---|
| `POSTGRES_PASSWORD` | PostgreSQL local (Docker) | `docker-compose.yml` | Mot de passe du superutilisateur du conteneur | Oui (dev local) | Développement seulement | Aucun |
| `KOEDA_OWNER_PASSWORD` | `packages/db` (migrations) | `packages/db/dev/init-roles.sh`, `packages/db/src/migrate.ts` | Rôle propriétaire : seul à migrer le schéma | Oui | Tous | Aucun (jamais utilisé par une app en service) |
| `KOEDA_APP_PASSWORD` | `apps/app` | `packages/db/dev/init-roles.sh` → sert à construire `DATABASE_URL` | Rôle applicatif soumis à la RLS | Oui | Tous | `DATABASE_URL` et `TEST_DATABASE_URL` l'utilisent (même rôle, bases différentes) |
| `KOEDA_WORKER_PASSWORD` | `apps/worker` (à venir) | `packages/db/dev/init-roles.sh` | Rôle du worker (tâches planifiées) | Oui (quand le worker existera) | Tous | Aucun |
| `KOEDA_ADMIN_PASSWORD` | `apps/admin` | `packages/db/dev/init-roles.sh` → sert à construire `ADMIN_DATABASE_URL` | Rôle `koeda_admin_ops` : lecture étendue, écriture limitée (essai, tarifs, schéma `ops`) | Oui | Tous | Aucun |
| `MIGRATION_DATABASE_URL` | `packages/db` | `packages/db/src/migrate.ts` | Chaîne de connexion complète, rôle `koeda_owner` | Oui | Tous | Aucun |
| `DATABASE_URL` | `apps/app` | `apps/app/lib/env.ts`, `apps/app/lib/db.ts` | Connexion applicative, rôle `koeda_app`, RLS active | Oui | Tous | Aucun |
| `TEST_DATABASE_URL` | Tests (racine, `vitest`) | `vitest.config.ts` (chargé en env), tests `*.test.ts` | Même rôle que `DATABASE_URL`, pour tester la vraie RLS | Oui (pour lancer les tests de base) | Développement / CI | Partage le rôle `koeda_app` avec `DATABASE_URL`, jamais la même base en production |
| `ADMIN_DATABASE_URL` | `apps/admin` | `apps/admin/lib/env.ts` | Connexion console, rôle `koeda_admin_ops` | Oui | Tous | Aucun |
| `ADMIN_AUTH_SECRET` | `apps/admin` | `apps/admin/lib/env.ts`, `apps/admin/lib/auth.ts` | Secret Better Auth de la console | Oui | Tous | **Ne doit jamais être partagé** avec `BETTER_AUTH_SECRET` |
| `ADMIN_AUTH_URL` | `apps/admin` | `apps/admin/lib/env.ts` | Adresse publique de la console | Oui | Tous | Aucun |
| `BETTER_AUTH_SECRET` | `apps/app` | `apps/app/lib/env.ts`, `apps/app/lib/auth.ts` | Secret Better Auth du back-office / espace partenaire | Oui | Tous | **Ne doit jamais être partagé** avec `ADMIN_AUTH_SECRET` |
| `BETTER_AUTH_URL` | `apps/app` **et** `apps/admin` | `apps/app/lib/env.ts`, `apps/admin/lib/env.ts` | Adresse publique du back-office (liens « Ouvrir » depuis la console) | Oui | Tous | Lue par les deux apps, valeur identique (c'est l'adresse de `apps/app`, pas un secret) |
| `TURNSTILE_SECRET_KEY` | `apps/app` | `apps/app/lib/env.ts` | Clé serveur Cloudflare Turnstile | Oui | Tous | Clés de test officielles en dev ; **interdites en production** (vérifié par `env.ts`) |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | `apps/app` (client) | `apps/app/lib/env.ts`, composants d'auth | Clé publique Turnstile | Oui | Tous | Exposée au navigateur par nature (`NEXT_PUBLIC_`) |
| `PUBLIC_SITE_URL` | `apps/app` | `apps/app/lib/env.ts` | Lien porté par « Koeda » dans les documents générés | Non | Tous | Aucun |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | `apps/app` | `apps/app/lib/env.ts`, `apps/app/lib/auth.ts` | OAuth Google (connexion agence) | Non (bouton masqué si absent) | Tous | Aucun |
| `APPLE_CLIENT_ID` / `APPLE_TEAM_ID` / `APPLE_KEY_ID` / `APPLE_PRIVATE_KEY` | `apps/app` | `apps/app/lib/env.ts`, `apps/app/lib/auth.ts` | OAuth Apple (HTTPS obligatoire) | Non | Tous | Aucun |
| `KPAY_API_KEY` / `KPAY_SECRET_KEY` / `KPAY_WEBHOOK_SECRET` | `apps/app` | `apps/app/lib/env.ts`, `apps/app/lib/kpay.ts` | Paiement des abonnements | Non en dev (paiement indisponible sans elles) ; **obligatoire en production** | Tous | Aucun ; `env.ts` refuse une clé `kpay_test_` en production |
| `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` / `VAPID_SUBJECT` | `apps/app` | `apps/app/lib/env.ts`, `apps/app/lib/notify.ts` | Web Push (notifications onglet fermé) | Non (sans elles : notifications onglet ouvert seulement) | Tous | Aucun |
| `VITE_API_URL` | `apps/driver` (build uniquement) | `apps/driver/src/data.ts` | Adresse HTTPS publique de l'API visée par l'APK | Non en développement (proxy Vite) ; **obligatoire pour un APK destiné à un vrai téléphone** | Build de production uniquement | Aucun |
| `NODE_ENV` | `apps/app`, `apps/admin` | `lib/env.ts` des deux apps | Active les garde-fous de production (clés de test interdites) | Non (défaut `development`) | Tous | Partagée par convention Node, pas un secret applicatif |

## Points de vigilance

- **Jamais partagés** : `BETTER_AUTH_SECRET` et `ADMIN_AUTH_SECRET` doivent rester deux valeurs distinctes — un secret commun romprait l'isolement entre le back-office et la console (voir § 10 de la mission, séparation des applications).
- **Un seul `.env`** à la racine (convention du projet) : toutes les apps et `packages/db` y lisent leurs variables ; aucune app ne doit avoir son propre `.env` local non versionné en plus.
- **Production** : `env.ts` (apps/app) refuse au démarrage les clés Turnstile et KPay de test — vérifié dans le code, pas supposé.
- Variables encore absentes car le lot correspondant n'existe pas : celles d'`apps/worker` (hors `KOEDA_WORKER_PASSWORD`, déjà prévu) et d'`apps/realtime`.
