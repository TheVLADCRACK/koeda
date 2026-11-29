# SECURITY_AUDIT.md

Audit de sécurité — 23/11/2026, mis à jour le 23/11/2026 après corrections. **Audit statique du code et vérifications ciblées en local, sur données de test.** Aucun test d'intrusion actif (injection réelle, SSRF, scan automatisé) n'a été lancé contre un serveur en ligne : il n'y en a pas, rien n'est déployé. Les points marqués NON TESTÉ demandent un environnement de staging réel pour être vérifiés activement.

**S1 corrigé et vérifié (validation du porteur du 23/11). S2 : correctif tenté puis annulé, voir ci-dessous — aucun risque supplémentaire introduit.**

## Confirmé conforme (lu dans le code, aujourd'hui)

| # | Point | Preuve |
|---|---|---|
| 1 | CSRF | `apps/app/lib/api.ts` refuse toute écriture dont l'en-tête `Origin` ne correspond pas à `BETTER_AUTH_URL`, sauf `/api/auth/*` (Better Auth gère son propre contrôle), le webhook KPay (vérifié par signature HMAC) et `/api/driver/*` (jeton Bearer, jamais de cookie) |
| 2 | CORS de l'app livreur | Liste blanche stricte (`https://localhost`, `capacitor://localhost`, `http://localhost:5173`), `credentials: false` — pas de `*` |
| 3 | Force brute (connexion) | `apps/app/lib/login-guard.ts` : 5 échecs → blocage 15 min, par compte et par IP |
| 4 | Force brute (activation livreur) | Même garde, appliquée au numéro de téléphone (`lib/routes/driver.ts`), ajoutée le 22/11 |
| 5 | Limite de débit (Better Auth) | `apps/app/lib/auth.ts` : `rateLimit` configuré sur l'envoi de code e-mail et la demande de réinitialisation (3/min) |
| 6 | Taille des requêtes | `bodyLimit(64 Ko)` global sur l'API Hono |
| 7 | Secrets de production | `apps/app/lib/env.ts` refuse au démarrage une clé Turnstile ou KPay de test (`1x0000…`, `kpay_test_`) si `NODE_ENV=production` |
| 8 | Isolation multi-agence | RLS forcée sur toutes les tables `app.*`, contexte posé par `set_config` en début de transaction (`agencyId` jamais pris du client) ; vérifié par des tests d'intégration dédiés (`packages/db/src/*.test.ts`, 109 tests, RLS réelle via `TEST_DATABASE_URL`) |
| 9 | Mots de passe | Hachés par Better Auth (scrypt), jamais en clair ; codes d'activation livreur hachés (HMAC-SHA256), usage unique |
| 10 | Injections SQL | Drizzle ORM partout, aucune concaténation de chaîne dans une requête SQL (grep ciblé, aucune occurrence trouvée) |
| 11 | Tables sensibles | Argent et stock en ajout seulement (déclencheur `refuse_change`), vérifié par tests |

## Anomalies identifiées

| # | Sévérité | Composant | Description | État |
|---|---|---|---|---|
| S1 | P2 (moyen) | `apps/app/next.config.ts`, `apps/admin/next.config.ts` | Aucun en-tête de sécurité HTTP | **✅ Corrigé le 23/11.** `headers()` ajouté aux deux apps : `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Strict-Transport-Security`, `Permissions-Policy` (caméra/micro/géoloc désactivés) et une `Content-Security-Policy` (`apps/app` autorise `challenges.cloudflare.com` pour Turnstile, `apps/admin` n'autorise aucun domaine tiers — elle n'en charge aucun). Vérifié : en-têtes présents (`curl -I`), connexion back-office et console re-testées sans erreur CSP dans la console du navigateur. **Limite connue** : `script-src`/`style-src` gardent `'unsafe-inline'`/`'unsafe-eval'`, nécessaires à Next.js sans infrastructure de nonce — la CSP réduit la surface (domaines tiers, cadrage, objets) mais n'élimine pas tout XSS par script inline. Le widget Turnstile n'a pas pu être vu rendu en local (clés de test : il ne s'affiche pas, par conception, voir `lib/env.ts`), donc sa compatibilité CSP réelle reste à confirmer avec de vraies clés. |
| S2 | P3 (faible) | Dépendance `drizzle-kit` → `esbuild` (dev uniquement) | 4 vulnérabilités modérées (`npm audit`) | **Tenté puis annulé.** `drizzle-kit` 1.0.0-rc.5 corrige réellement la vulnérabilité (dépend d'`esbuild@^0.25.10`, hors de la plage vulnérable, confirmé par `npm audit` → 0 vulnérabilité après l'essai). Mais `drizzle-kit generate` échoue avec cette version candidate (`ERR_PACKAGE_PATH_NOT_EXPORTED`) : revert immédiat, `package-lock.json` et `packages/db/package.json` restaurés, `db:generate`/`db:migrate`/tests (109/109) revérifiés après restauration. **Aucune version stable publiée ne corrige ce point aujourd'hui** ; le risque réel reste nul en production (outil de développement, jamais exécuté sur le serveur). À reprendre quand `drizzle-kit` publiera une version 1.0 stable. |

## NON TESTÉ (nécessite un staging réel ou plus de temps)

- Tests actifs d'injection (XSS stocké/réfléchi, SSRF sur les URLs manipulables), IDOR par appels API directs avec jeton d'une autre agence, élévation de privilèges par manipulation de requêtes.
- Scan de ports, configuration serveur, exposition de ports, permissions systeme (rien n'est hébergé : pas de VPS, pas de Coolify encore).
- Analyse des dépendances au-delà de `npm audit` (pas d'outil SCA type Snyk/Dependabot branché).
- Authentification multifacteur côté agences (le CDC ne la prévoit que pour la console, déjà en place : code e-mail à chaque connexion admin).
- Téléversement de fichiers (aucun encore en service : le bucket Neon Object Storage n'est pas provisionné).

## Décision à prendre

Aucune : S1 est corrigé, S2 n'a pas de correctif stable disponible (essai documenté ci-dessus).
