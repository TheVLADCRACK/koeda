# Plan du site public Koeda (`apps/site`)

Statut : **proposition, à valider**. Consigne complète : `docs/PROMPT_SITE_PUBLIC.md`. Aucun code avant validation de ce plan puis des maquettes.

## 1. Décisions déjà validées (29/11/2026)

| Sujet | Décision |
|---|---|
| Hébergement | Hostinger **Cloud** (application Node.js) |
| Base | Projet Neon `koeda-site`, **AWS Francfort** (`aws-eu-central-1`), branches `main` (prod) et `dev` |
| Auth admin | **Better Auth 1.7.27 auto-hébergé dans `apps/site`**, tables dans `koeda-site` (Neon Auth n'a pas de second facteur après mot de passe) |
| Variables | `apps/site/.env` séparé (exception documentée à la règle du `.env` racine) |
| Animations | CSS + `IntersectionObserver`, **aucune bibliothèque** |
| Tarifs | Nouvelle route `GET /api/public/pricing` dans `apps/app` + copie de secours côté site |
| Démos | Copies dans `apps/site/components/demos/` depuis `maquettes/maquette.html` |
| Adresses | Articles `/blog/[slug]`, catégories `/blog/categorie/[slug]`, étiquettes `/blog/etiquette/[slug]`, auteurs `/blog/auteur/[slug]` |
| Liens vers l'app | Routes réelles : `/login` et `/signup` (pas `/connexion`, `/inscription`) |

## 2. Stack (mêmes versions que le monorepo)

Next.js 16.4.6, React 19.3.1, TypeScript 6.0.3, Tailwind 4.3.5, next-intl 4.15.3, Zod 4.6.7, Better Auth 1.7.27, Drizzle ORM 0.45.4 + drizzle-kit 0.31.11, `pg` 8.23.1 (connexion poolée Neon), Hugeicons, Geist Variable (déjà dans `packages/ui/assets/fonts`).

Réutilisé depuis le monorepo : `packages/ui` (jetons `tokens.css`, logos SVG, police), `packages/i18n` (fr/en, messages propres au site dans un espace de noms `site`), `packages/core` (règles pures : `whatsapp.ts` pour la démo de collage, `money.ts`, `billing.ts` : durée d'essai, remise annuelle). **Aucune dépendance à `packages/db`.**

### Dépendances nouvelles à approuver (une par une)

| Paquet | Poids / portée | Pourquoi | Alternative sans paquet |
|---|---|---|---|
| `sharp` | serveur uniquement, déjà présent via Next | WebP, suppression EXIF/GPS, tailles responsives | aucune raisonnable |
| `@tiptap/react` + `@tiptap/starter-kit` (+ extensions table, lien, image) | **admin seulement**, chargé à la demande (~80 Ko gz) | éditeur riche fiable, document stocké en **JSON** | `contenteditable` maison : fragile |
| `aws4fetch` | ~3 Ko, serveur | signature S3 pour Neon Object Storage (envoi, URL signées) | `@aws-sdk/client-s3` : beaucoup plus lourd |
| `diff` (jsdiff) | ~10 Ko, admin | comparaison des versions d'un article | diff maison, moins fiable |
| `qrcode` | **devDependency**, script uniquement | QR code SVG statique de `/livreur/telecharger` généré une fois | — |

Volontairement **sans paquet** : Search Console (JWT signé avec `node:crypto` + `fetch`), IndexNow, API de conversion des pixels, Turnstile, SendPulse (`fetch`), images Open Graph (`next/og`, inclus), graphiques (SVG à la main), glisser-déposer (HTML natif + boutons monter/descendre au clavier).

**Sécurité du contenu** : les articles sont stockés en JSON Tiptap et rendus côté serveur par un rendu maison à liste blanche (nœuds et marques connus, URL de liens filtrées `http(s)`/`mailto`/`tel`/relatives). Aucun HTML brut n'est jamais injecté → pas besoin de nettoyeur HTML.

## 3. Arborescence

```
apps/site/
  app/
    (public)/                 layout public : en-tête, pied, barre collante mobile
      page.tsx                accueil
      fonctionnalites/ tarifs/ comment-ca-marche/ simulateur/ aide/ contact/ a-propos/
      livreur/page.tsx  livreur/telecharger/route.ts (302 vers la dernière version)
      blog/ page.tsx  [slug]/  categorie/[slug]/  etiquette/[slug]/  auteur/[slug]/  rss.xml/route.ts
      legal/[page]/  maintenance/
      affilies/               emplacement réservé (page « bientôt »), noindex
    en/...                    version anglaise (mêmes pages, contenu traduit)
    blog/admin/               admin (rendu serveur, noindex, no-store)
      connexion/ code/ mot-de-passe-oublie/
      articles/ articles/[id]/ categories/ medias/ demandes/ apk/
      redirections/ liens/ pixels/ integrations/ statistiques/ sessions/
    api/
      auth/[...all]/          Better Auth
      admin/...               actions de l'admin (CSRF : Origin obligatoire)
      collect/                statistiques sans cookie (beacon)
      conversions/signup/     HMAC-SHA256 depuis l'app
      contact/                formulaire + Turnstile
      cron/[task]/            tâches planifiées (CRON_SECRET)
    sitemap.xml/ robots.txt/ llms.txt/ llms-full.txt/ manifest.webmanifest/ .well-known/security.txt/
    not-found.tsx error.tsx global-error.tsx
  components/  layout/ sections/ demos/ blog/ admin/ ui/
  db/          schema/*.ts  migrations/  seed.ts
  lib/         env.ts auth.ts db.ts storage.ts email.ts pricing.ts analytics.ts
               pixels.ts crypto.ts (AES-256-GCM) simulator.ts seo.ts render-post.tsx
  scripts/     create-admin.ts check-links.ts sitemap.ts qr.ts
  middleware.ts               redirections 301, 404 journalisées, en-têtes, noindex admin
  .env.example .htaccess .gitignore next.config.ts
```

## 4. Rendu et cache

| Zone | Rendu | Cache |
|---|---|---|
| Pages vitrine, tarifs, aide, livreur | statique (SSG), ISR 1 h | HTML court, fichiers versionnés 1 an `immutable` |
| Blog public | ISR, revalidation **à la publication** (`revalidateTag`) | idem |
| Tarifs | lus au build et toutes les heures depuis `APP_PRICING_URL` ; dernière valeur valide stockée en base du site ; repli sur cette copie si l'app ne répond pas (délai d'attente 3 s) | — |
| Admin et API | dynamique | `Cache-Control: private, no-store`, `X-Robots-Tag: noindex, nofollow` |

Le site reste entièrement servi si le VPS tombe : seuls les tarifs (copie en cache) et l'état du service dépendent de l'app. « Créer mon compte » interroge un point de santé léger de l'app ; s'il ne répond pas, le lien mène à `/maintenance`.

## 5. Schéma de base `koeda-site` (résumé ; détail dans `DATABASE_SITE.md` au lot 6)

| Domaine | Tables |
|---|---|
| Auth (Better Auth) | `user`, `session`, `account`, `verification`, `two_factor` ; + `admin_login_log` |
| Blog | `authors`, `categories` (ordre), `tags`, `posts` (statut, dates, SEO, `content` JSONB, `is_test`), `post_tags`, `post_revisions`, `post_faq`, `post_comments` (mode relecture) |
| Médias | `media` (clé, tailles, alt, source, licence, crédit), `media_usage` |
| Liens | `redirects` (de → vers, compteur, origine auto/manuelle ; sans chaîne), `broken_links`, `not_found_log` |
| Demandes | `contact_requests` (statut : nouvelle, contactée, convertie, sans suite) |
| APK | `apk_releases` (version, code, taille, SHA-256, notes, statut, clé de stockage) |
| Réglages | `integrations` (valeur chiffrée AES-256-GCM, 4 derniers caractères), `pixels`, `pricing_cache` |
| Mesure | `analytics_pageviews`, `analytics_events`, `analytics_daily`, `search_console_daily`, `conversion_events`, `conversion_dispatch_log` |

Rétention : données brutes de mesure purgées après 395 jours (agrégats conservés) ; `not_found_log` 90 jours ; `admin_login_log` 13 mois. Slug `admin` refusé par contrainte `CHECK` sur `posts` et `categories`.

Rôles : un rôle `site_owner` pour les migrations, un rôle `site_app` (lecture/écriture sans DDL) pour l'application, principe du moindre privilège comme `packages/db`.

## 6. Démos (copies de `maquette.html`, données fictives Yaoundé / Douala, FCFA)

| # | Démo | Source maquette | Mobile |
|---|---|---|---|
| 1 | Héros : commandes qui arrivent, statuts qui avancent, montant encaissé qui monte | A-12 + A-13 | version mobile du tableau de bord |
| 2 | Pipeline En attente → Lancer → En cours → Livrée / Annulée / Échec | A-13, A-14 | colonnes en onglets glissables |
| 3 | Collage WhatsApp → commande (vrai parseur `packages/core/whatsapp.ts`) | A-15 | plein écran |
| 4 | App livreur dans un cadre de téléphone | D-03, D-05, D-06 | plein cadre |
| 5 | Caisse du jour / reversements d'un partenaire | A-23, A-26, P-06 | cartes empilées |
| 6 | Statistiques : courbe livraisons et encaissements qui se dessine | A-44 | graphique simplifié |

Chaque démo : aperçu statique léger dans le HTML, puis `import()` dynamique quand elle approche de l'écran (`rootMargin` 200 px), styles en CSS Modules (isolés), pause hors écran, version figée en `prefers-reduced-motion`, aucun `touch-action: none` ni écouteur bloquant le défilement.

## 7. Statistiques et conversions (sans cookie)

- Empreinte journalière : `SHA-256(sel du jour ‖ IP ‖ user-agent)`, sel régénéré chaque jour et jamais conservé au-delà ; l'IP n'est jamais stockée.
- Beacon `navigator.sendBeacon` vers `/api/collect` (pages vues, profondeur et durée de lecture, clics « Créer mon compte » avec emplacement, WhatsApp, APK, simulation, démo).
- `kv` (identifiant aléatoire) + UTM de la première visite en `sessionStorage` → ajoutés à `/signup`. **À signaler dans la politique de confidentialité, à valider.**
- `POST /api/conversions/signup` : HMAC-SHA256 avec `SITE_CONVERSION_SECRET`, fenêtre de 5 min, `event_id` unique (rejeu refusé).
- Pixels chargés seulement après consentement marketing ; même `event_id` côté navigateur et API de conversion.

## 8. Tâches planifiées (cron Hostinger → `GET /api/cron/[task]` avec `CRON_SECRET`)

| Tâche | Fréquence |
|---|---|
| Publication des articles programmés | toutes les 5 min |
| Agrégation des statistiques + purge | chaque nuit |
| Search Console | chaque nuit |
| Vérification des liens | chaque semaine |
| Rafraîchissement des tarifs | toutes les heures |

À vérifier au lot 0 : présence du cron dans hPanel pour une application Node.js Cloud. Repli si absent : déclenchement par le worker du VPS (`apps/worker`, à venir). Une panne du VPS ne ferait alors que retarder ces tâches, jamais le service du site.

## 9. Build et déploiement Hostinger

- `next.config.ts` : `output: 'standalone'`, `outputFileTracingRoot` = racine du monorepo, `transpilePackages` pour `@koeda/core`, `@koeda/ui` et `@koeda/i18n` (comme `apps/app`).
- Construction : `npm run build -w @koeda/site` → archive de `.next/standalone` + `.next/static` + `public` → envoi sur Hostinger, démarrage `node apps/site/server.js`, Node 22 ou 24.
- À vérifier au premier déploiement : envoi d'une archive ou build par Hostinger depuis GitHub avec un sous-dossier de monorepo ; prise en compte ou non du `.htaccess` devant le processus Node. Les mêmes règles (HTTPS, en-têtes, cache, redirections) existent aussi dans `next.config.ts` et `middleware.ts`.
- DNS : seul l'enregistrement `koeda.nerix.site` (domaine nu) pointe vers Hostinger ; `app.` et `admin.` restent sur le VPS.

## 10. Modifications hors `apps/site` (chacune soumise à accord au moment du lot)

| Où | Quoi | Lot |
|---|---|---|
| `apps/app` | `GET /api/public/pricing` (lecture seule, CORS limité au site, cache 1 h) | 2 |
| `apps/app` | lire `kv`, `utm_*` et `plan` sur `/signup`, les garder jusqu'à la création du compte, puis appeler `/api/conversions/signup` (signé) | 7 |
| racine | script `dev:site` ; CLAUDE.md et `docs/ENVIRONMENT.md` (exception `.env`) | 0 |
| `packages/i18n` | espace de noms `site` dans `fr.json` / `en.json` (ou fichiers propres au site, à trancher) | 0 |

## 11. Découpage en lots

| Lot | Contenu | Validation |
|---|---|---|
| **M** | `maquettes-site.html` : accueil, tarifs, `/livreur`, article, liste du blog, admin (articles, éditeur, statistiques), en mobile et ordinateur, avec les animations clés | **tu valides avant tout code** |
| 0 | Socle : projet Next, `env.ts` Zod, design (jetons, Geist), i18n, en-tête, pied, barre collante, 404/500, en-têtes de sécurité, `.env.example`, `.gitignore`, `.htaccess` | build OK |
| 1 | Pages publiques (accueil, fonctionnalités, comment ça marche, aide, contact statique, à propos, légal en brouillon, maintenance, `/affilies` réservé) | parcours mobile 320–1920 px |
| 2 | Tarifs + route `/api/public/pricing` dans l'app (accord) + repli | prix identiques à la console |
| 3 | Démos 1 à 6 | budget JS initial < 150 Ko |
| 4 | Neon `koeda-site` (accord), schéma, stockage, `/livreur`, `/livreur/telecharger`, admin APK | téléchargement réel sur un Android |
| 5 | Auth admin : mot de passe + code e-mail, `ADMIN_EMAILS`, limitation, Turnstile, sessions, journal, `admin:create` | tests d'intégration auth |
| 6 | Blog public + admin (articles, éditeur, versions, SEO, FAQ, catégories, médias, relecture, IndexNow) | création → publication → restauration |
| 7 | Statistiques, consentement, pixels, API de conversion, conversion des inscriptions (accord pour l'app) | déduplication vérifiée |
| 8 | SEO/GEO : sitemap, robots, llms.txt, llms-full.txt, security.txt, RSS, données structurées, OG auto | validateurs officiels |
| 9 | Simulateur, contact + WhatsApp + demandes, Search Console, redirections, liens cassés, 404 | tests unitaires des formules |
| 10 | Sécurité, performance, accessibilité, `SECURITY_AUDIT_SITE.md`, recette complète | Lighthouse mobile ≥ 90/95 |
| 11 | 3 articles de test | score SEO complet |
| 12 | Plan éditorial puis 50 articles | **seulement après ta validation du site entier** |

## 12. Points ouverts (à trancher pendant les maquettes ou les lots)

- SendPulse n'est pas encore branché dans l'app (`apps/app/lib/email.ts` écrit les codes dans le terminal). Le site aura sa propre clé ; il faut le compte SendPulse et un expéditeur vérifié.
- Vérification des mots de passe compromis : liste locale des mots de passe les plus courants (sans service externe), ou Have I Been Pwned par k-anonymat, à valider.
- Mode relecture et rédaction assistée par IA : fournisseur et clé à choisir au lot 6.
- Datacenter Hostinger Cloud : à confirmer pour vérifier la proximité avec Francfort.
