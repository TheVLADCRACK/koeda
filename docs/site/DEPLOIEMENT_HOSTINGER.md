# Déploiement sur Hostinger (offre Cloud, application Node.js)

Le porteur déploie ; ce document décrit chaque étape. Node 22 ou 24.

## 1. Préparer (une fois)

1. **Neon** : projet `koeda-site` déjà créé (Francfort), base migrée, Neon Auth activé (inscription désactivée, Google retiré), bucket public `koeda-site-public`.
   - Neon > Auth > *Trusted domains* : `https://koeda.nerix.site` (déjà ajouté). Désactiver *Allow localhost* en production.
   - Neon > Auth > *Email provider* : Neon envoie les codes. Pour un expéditeur à votre nom, renseigner un SMTP (facultatif).
   - Créer une branche `dev` (Neon > Branches > depuis `main`) pour les essais locaux, et mettre ses adresses dans le `.env` local.
2. **Secrets** : générer `SITE_AUTH_SECRET`, `SITE_ENCRYPTION_KEY`, `NEON_AUTH_COOKIE_SECRET` (`openssl rand -base64 32`), `SITE_CONVERSION_SECRET`, `CRON_SECRET` (`openssl rand -base64 48`), `INDEXNOW_KEY` (`openssl rand -hex 16`). Tous différents.
3. **Turnstile** : créer un widget Cloudflare pour `koeda.nerix.site` (clés de production : les clés de test sont refusées au démarrage).
4. **Application (VPS)** : dans son `.env`, `SITE_CONVERSION_URL=https://koeda.nerix.site/api/conversions/signup` et le même `SITE_CONVERSION_SECRET`.
5. **DNS** : seul l'enregistrement du domaine nu `koeda.nerix.site` pointe vers Hostinger (A/AAAA ou CNAME donnés par hPanel). Ne pas toucher `app.`, `admin.`, `rt.`, `staging.` (VPS).

## 2. Construire

```bash
npm ci
npm run lint -w @koeda/site && npm run typecheck -w @koeda/site && npm test -w @koeda/site
NODE_ENV=production npm run build -w @koeda/site
```

Le build autonome se trouve dans `apps/site/.next/standalone/` (il contient `apps/site/server.js` et les seuls paquets utilisés). Assembler le dossier à envoyer :

```bash
cd apps/site
rm -rf deploy && mkdir deploy
cp -R .next/standalone/. deploy/
cp -R .next/static deploy/apps/site/.next/static
cp -R public deploy/apps/site/public
cp .htaccess deploy/
cd deploy && zip -qr ../koeda-site.zip . && cd ..
```

## 3. Mettre en ligne (hPanel)

1. hPanel > Sites web > *Ajouter* > **Application web Node.js** > *Importer des fichiers* (archive `koeda-site.zip`) — ou *Depuis GitHub* si vous préférez que Hostinger construise (indiquer alors le dossier `apps/site`, commande `npm run build`, à vérifier : l'outil doit installer les dépendances du monorepo à la racine).
2. Version de Node : 22.x ou 24.x. **Commande de démarrage** : `node apps/site/server.js`. Port : celui fourni par Hostinger (variable `PORT`, lue par le serveur Next autonome).
3. **Variables d'environnement** : copier celles de `apps/site/.env.example` remplies (pas de fichier `.env` dans l'archive).
4. Domaine : associer `koeda.nerix.site`, SSL activé.
5. Migrations (depuis votre poste, avec `DATABASE_URL_OWNER` de production) : `npm run db:migrate -w @koeda/site`, puis `npm run db:seed -w @koeda/site`.
6. Administrateur : `npm run admin:create -w @koeda/site -- --email … --name …` puis choisir le mot de passe sur `/blog/admin/mot-de-passe-oublie`.

## 4. Tâches planifiées (hPanel > Avancé > Tâches cron)

| Fréquence | Commande |
|---|---|
| toutes les 5 min | `curl -fsS -H "Authorization: Bearer <CRON_SECRET>" https://koeda.nerix.site/api/cron/publish` |
| toutes les heures | `… /api/cron/pricing` |
| chaque nuit 02:15 | `… /api/cron/aggregate` |
| chaque nuit 03:30 | `… /api/cron/search-console` |
| chaque lundi 04:00 | `… /api/cron/links` |

Une tâche déjà en cours répond 409 (verrou en base) ; une tâche en échec s'affiche sur le tableau de bord de l'admin. Si le cron n'est pas disponible, le worker du VPS peut appeler les mêmes adresses.

## 5. Liste de contrôle après déploiement

- [ ] `https://koeda.nerix.site` : accueil, démos, tarifs (prix lus dans l'app), `/en`.
- [ ] `http://` et `www.` redirigent en 301 vers `https://koeda.nerix.site`.
- [ ] En-têtes présents (`curl -I`) : `strict-transport-security`, `content-security-policy`, `x-frame-options`.
- [ ] `/blog/admin` : `X-Robots-Tag: noindex` et `Cache-Control: private, no-store` ; connexion mot de passe + code.
- [ ] `/livreur` sur un Android : téléchargement et installation de l'APK ; admin > APK > « Vérifier les en-têtes ».
- [ ] Formulaire de contact (Turnstile) → demande visible dans l'admin.
- [ ] « Créer mon compte » ouvre `app.koeda.nerix.site/signup?lang=fr&kv=…` ; compte créé → conversion visible dans Statistiques.
- [ ] `/sitemap.xml`, `/robots.txt`, `/llms.txt`, `/blog/rss.xml`, `/.well-known/security.txt` répondent 200.
- [ ] Search Console : propriété validée, sitemap soumis ; Bing Webmaster : sitemap soumis ; `npm run sitemap`.
- [ ] Lighthouse mobile ≥ 90 / 95 / 95 / 95.
- [ ] Neon Auth : *Allow localhost* désactivé.

## Mise à jour

Reconstruire (étape 2), envoyer la nouvelle archive, redémarrer l'application dans hPanel. Si le schéma a changé : `npm run db:migrate -w @koeda/site` **avant** le redémarrage (les migrations ajoutent, elles ne suppriment pas). Garder l'archive précédente pour le retour arrière.
