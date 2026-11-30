# Base de données `koeda-site` (Neon)

Projet Neon **koeda-site** (`dry-violet-43340298`, organisation Nerix Technology), région AWS Francfort (`aws-eu-central-1`), PostgreSQL 17, base `koeda_site`.
Branche `main` = production. Rôles : `site_owner` (migrations, propriétaire), `site_app` (application : lecture/écriture des données, aucun droit sur le schéma, ajout seulement sur `conversion_events`).
Schéma `neon_auth` : utilisateurs et sessions de Neon Auth (géré par Neon, non modifié par nos migrations).

```mermaid
erDiagram
  categories ||--o{ posts : classe
  authors ||--o{ posts : ecrit
  media ||--o{ posts : couverture
  posts ||--o{ post_tags : ""
  tags ||--o{ post_tags : ""
  posts ||--o{ post_faq : ""
  posts ||--o{ post_revisions : versions
  posts ||--o{ post_comments : relecture
  posts ||--o{ broken_links : ""
```

| Table | Rôle | Rétention |
|---|---|---|
| `authors`, `categories`, `tags`, `posts`, `post_tags`, `post_faq` | blog (`posts.content` = JSON de l'éditeur ; slug `admin` interdit par contrainte) | permanente |
| `post_revisions` | historique des versions (manuel à chaque enregistrement, automatique au plus toutes les 10 min) | permanente |
| `post_comments` | mode relecture : à résoudre avant publication | permanente |
| `media` | médiathèque (clé `media/<uuid>`, tailles WebP, texte alternatif, source, licence, crédit) | permanente |
| `redirects`, `broken_links`, `not_found_log` | 301 sans chaîne, liens morts (vérification hebdomadaire), 404 réelles | 404 : 90 jours |
| `contact_requests` | demandes de démo (nouvelle, contactée, convertie, sans suite) | 3 ans (à purger à la main) |
| `apk_releases` | versions de l'APK (taille, SHA-256, notes, statut) | permanente |
| `integrations`, `pixels` | clés chiffrées AES-256-GCM (`SITE_ENCRYPTION_KEY`), 4 derniers caractères | permanente |
| `settings` | copie de secours des tarifs, sels quotidiens de la mesure (détruits chaque nuit) | — |
| `analytics_pageviews`, `analytics_events` | mesure brute sans cookie (visiteur = hachage du jour) | 395 jours (`ANALYTICS_RAW_RETENTION_DAYS`) |
| `analytics_daily` | agrégats par jour et dimension | permanente |
| `conversion_events`, `conversion_dispatch_log` | inscriptions confirmées, envois aux plateformes | journal : 90 jours |
| `search_console_daily` | clics, impressions, CTR, position par page et requête | permanente |
| `admin_login_log`, `admin_mfa_sessions` | journal de connexion (IP tronquée), sessions passées par le code e-mail | journal : 13 mois |
| `rate_limits`, `cron_runs` | limitation de débit, verrous des tâches planifiées | courte |

Index principaux : `posts(lang, slug)` unique, `posts(status, published_at)`, `analytics_pageviews(day)`, `(post_id, day)`, `(visit_id)`, `analytics_events(day, name)`, `search_console_daily(page)`.

Migrations : `npm run db:generate -w @koeda/site` après modification de `db/schema.ts` (relire le SQL), puis `npm run db:migrate -w @koeda/site` (rejoue aussi `db/manual/*.sql`, idempotents).
