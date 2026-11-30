# Site public Koeda (`apps/site`)

Site vitrine, page de téléchargement de l'application livreur, blog, administration du blog et statistiques.
Hébergé sur Hostinger (application Node.js), base et fichiers dans le projet Neon **koeda-site** (Francfort), totalement séparé de l'application (VPS).

## Lancer en local

```bash
cp apps/site/.env.example apps/site/.env   # puis remplir (voir le tableau ci-dessous)
npm install
npm run db:migrate -w @koeda/site          # rôle site_owner
npm run db:seed -w @koeda/site             # catégories et auteur de départ (idempotent)
npm run dev:site                           # http://localhost:3002
```

| Commande | Rôle |
|---|---|
| `npm run dev -w @koeda/site` | serveur de développement (port 3002) |
| `npm run build -w @koeda/site` / `start` | build autonome (`.next/standalone`) et démarrage |
| `npm run lint` / `typecheck` / `test` (`-w @koeda/site`) | contrôles ; tests : `lib/*.test.ts` |
| `npm run db:generate` / `db:migrate` / `db:seed` | schéma Drizzle (`db/schema.ts`), migrations, données de départ |
| `npm run admin:create -- --email … --name …` | crée un administrateur (adresse obligatoirement dans `ADMIN_EMAILS`) |
| `npm run sitemap` | signale le sitemap et les pages clés à IndexNow |
| `npm run check:links` | lance la vérification des liens des articles |
| `npm run import:articles` | importe les articles de `content/articles/*.md` (images comprises) |

## Où est quoi

Voir [ARCHITECTURE_SITE.md](ARCHITECTURE_SITE.md). Base : [DATABASE_SITE.md](DATABASE_SITE.md). Démos : [DEMOS.md](DEMOS.md). Simulateur : [SIMULATEUR.md](SIMULATEUR.md). Mesure et pixels : [CONVERSIONS.md](CONVERSIONS.md). SEO : [SEO_GEO.md](SEO_GEO.md). Admin : [ADMIN_BLOG.md](ADMIN_BLOG.md). Mise en ligne : [DEPLOIEMENT_HOSTINGER.md](DEPLOIEMENT_HOSTINGER.md), [RETOUR_ARRIERE.md](RETOUR_ARRIERE.md). Sécurité : [SECURITY_AUDIT_SITE.md](SECURITY_AUDIT_SITE.md).
