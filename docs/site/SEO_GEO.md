# SEO et visibilité dans les moteurs IA

## Fichiers générés

| Adresse | Contenu | Mise à jour |
|---|---|---|
| `/sitemap.xml` | index → `/sitemaps/pages.xml` (pages FR/EN avec `hreflang`, légal), `posts.xml` (articles indexables, `lastmod` réel), `taxonomies.xml` (catégories avec articles, étiquettes ≥ 3 articles, auteurs) | ISR 1 h + à chaque publication |
| `/robots.txt` | tout autorisé sauf `/blog/admin`, `/api/`, recherche et tri, téléchargement, maintenance, affiliés ; robots IA (GPTBot, ClaudeBot, PerplexityBot, Google-Extended…) autorisés si `ALLOW_AI_CRAWLERS=true` | au build |
| `/llms.txt` | format llmstxt.org : résumé, pages clés, 30 derniers articles | ISR 1 h + publication |
| `/llms-full.txt` | produit, offres et prix à jour, FAQ, texte des articles publiés | ISR 1 h + publication |
| `/blog/rss.xml` | 30 derniers articles | ISR 1 h + publication |
| `/.well-known/security.txt` | contact (`SECURITY_CONTACT`), expiration à 300 jours | au build |
| `/manifest.webmanifest` | nom, icônes, couleurs | au build |
| `/og?title=…` | image Open Graph 1200 × 630 générée depuis le titre | à la demande, cache 1 jour |
| `/indexnow-key` | clé IndexNow (`keyLocation`) | — |

IndexNow est appelé à chaque publication et mise à jour manuelle d'un article (`lib/indexnow.ts`) ; `npm run sitemap` le déclenche pour les pages clés.

## Données structurées

`Organization` et `WebSite` (avec recherche) sur toutes les pages ; `SoftwareApplication` avec les offres réelles (accueil, tarifs) ; `FAQPage` (accueil, aide, tarifs, articles avec FAQ) ; `BreadcrumbList` ; `BlogPosting` + `Person` (articles, pages auteur) ; `HowTo` (comment ça marche) ; `MobileApplication` (/livreur).

## Règles

- Une adresse par contenu : français à la racine, `/fr/...` → 301, barre oblique finale → 301, articles uniquement sous `/blog/[slug]` (la version anglaise d'un article n'existe que s'il est traduit ; `/en/blog/...` → 301 vers le français).
- Changement d'adresse d'un article ou d'une catégorie → 301 automatique, les anciennes redirections sont repointées (jamais de chaîne).
- Étiquettes avec moins de 3 articles : `noindex` et absentes du sitemap. Recherche du blog : `noindex`.
- Titre et description uniques par page, canonique, Open Graph, Twitter, `theme-color`.

## Liste de contrôle d'un article (score SEO de l'éditeur)

Mot-clé principal défini ; présent dans le titre, l'introduction, au moins un H2 et l'adresse ; titre SEO de 30 à 60 caractères ; méta-description de 110 à 155 ; au moins 900 mots ; au moins 3 H2 ; au moins 3 liens internes ; un bloc d'appel à l'action ; texte alternatif sur toutes les images ; FAQ d'au moins 2 questions ; image de couverture ; densité du mot-clé ≤ 2,5 %. S'y ajoutent la lisibilité (phrases > 28 mots, paragraphes > 120 mots, voix passive), l'alerte de cannibalisation et les suggestions de liens internes.
