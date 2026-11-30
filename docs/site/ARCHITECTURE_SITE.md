# Architecture du site public

## Principes

- **Aucun accès à la base de l'application.** Le site lit seulement deux routes publiques de l'app : `GET /api/public/pricing` (tarifs, source de vérité `plan_prices`) et `GET /api/health`. Si l'app ne répond pas : copie des tarifs en base du site, et « Créer mon compte » mène à `/maintenance`.
- **Rendu statique ou ISR partout** (pages vitrine, blog) ; dynamique seulement pour l'admin, les API et la recherche du blog.
- **JavaScript minimal** : un script de site (`components/layout/boot.tsx`) + îlots (menu natif `<details>`, tarifs, simulateur, démos chargées à l'approche de l'écran).
- **Animations** : CSS + `IntersectionObserver`, aucune bibliothèque ; transform/opacity pour le mouvement continu ; pause hors écran (`data-anim` → `.paused`) ; version figée complète en `prefers-reduced-motion`.

## Dossiers

| Dossier | Contenu |
|---|---|
| `app/[lang]/` | pages publiques. Le français est servi à la racine (`proxy.ts` réécrit `/x` → `/fr/x`), l'anglais sous `/en`. `/fr/...` redirige en 301 vers la racine. |
| `app/blog/admin/` | administration (racine de mise en page à part) : `(auth)` connexion en deux étapes, `(panel)` écrans, `(preview)` aperçu |
| `app/api/` | `collect` (mesure), `contact`, `conversions/signup`, `cron/[task]`, `admin/*` (médias, APK, IA, export), `auth/[...path]` (proxy Neon Auth réduit à la session) |
| `app/sitemap.xml`, `sitemaps/`, `robots.ts`, `llms.txt`, `llms-full.txt`, `.well-known/security.txt`, `og`, `blog/rss.xml`, `livreur/telecharger` | fichiers techniques |
| `components/` | `layout` (en-tête, pied, bandeau cookies, script), `sections`, `demos`, `blog`, `admin`, `ui` |
| `content/` | textes FR/EN (`fr.ts`, `en.ts`), pages légales (`legal.ts`), articles à importer (`articles/`) |
| `lib/` | serveur : base, auth, stockage, mesure, pixels, cron, SEO ; pur et testé : `simulator.ts`, `seo-score.ts`, `doc.ts`, `password.ts`, `conversion-sig.ts` |
| `db/` | schéma Drizzle, migrations, `manual/*.sql` (droits), `seed.ts` |

## Dépendances au monorepo

`@koeda/ui` (jetons, police Geist, logos copiés par `scripts/prepare.mjs`) et `@koeda/core` (analyseur WhatsApp de la démo de collage). Pas de `@koeda/db` ni `@koeda/i18n` (textes propres au site). Le build `standalone` embarque ce qui est utilisé (`outputFileTracingRoot` = racine du monorepo).

## Cache

| Ressource | Cache |
|---|---|
| `/_next/static/*`, police | 1 an, immuable |
| Pages vitrine | ISR (tarifs 1 h, livreur 5 min), revalidées à la publication d'un article |
| Admin, API | `private, no-store`, `X-Robots-Tag: noindex` |
| Médias (Neon Object Storage) | 1 an, immuable (nom de fichier unique) |
