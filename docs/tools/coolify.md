# Coolify : référence pour un monorepo Node.js et PostgreSQL 17 privé sur VPS

**Date de consultation : 20/11/2026**
**Version :** aucune version courante indiquée par la doc. Repères : les GitHub deployments exigent Coolify v4.7.0+ ; la page de mise à jour cite 4.7.2 comme exemple de tag.

## Sources lues

- https://coolify.io/docs
- https://coolify.io/docs/start-with-self-hosted (installation)
- https://coolify.io/docs/applications
- https://coolify.io/docs/applications/sources/overview
- https://coolify.io/docs/applications/sources/github/app
- https://coolify.io/docs/applications/builds/overview
- https://coolify.io/docs/applications/builds/nixpacks/deploy
- https://coolify.io/docs/applications/builds/dockerfile
- https://coolify.io/docs/applications/builds/docker-compose
- https://coolify.io/docs/applications/configuration/overview
- https://coolify.io/docs/applications/configuration/advanced
- https://coolify.io/docs/applications/configuration/environment-variables
- https://coolify.io/docs/applications/configuration/health-checks
- https://coolify.io/docs/applications/configuration/resource-limits
- https://coolify.io/docs/applications/deployments/overview
- https://coolify.io/docs/applications/deployments/automatic-deployments
- https://coolify.io/docs/applications/deployments/preview-deployments
- https://coolify.io/docs/applications/deployments/rolling-updates
- https://coolify.io/docs/applications/operations/scheduled-tasks
- https://coolify.io/docs/core/networking/domains
- https://coolify.io/docs/core/networking/dns
- https://coolify.io/docs/core/networking/proxy/overview
- https://coolify.io/docs/databases
- https://coolify.io/docs/databases/postgresql
- https://coolify.io/docs/databases/backups
- https://coolify.io/docs/databases/restore
- https://coolify.io/docs/databases/ssl
- https://coolify.io/docs/core/s3-storage/overview
- https://coolify.io/docs/core/infrastructure/servers/firewall
- https://coolify.io/docs/core/infrastructure/servers/openssh
- https://coolify.io/docs/core/security/credentials/api-tokens
- https://coolify.io/docs/api/overview
- https://coolify.io/docs/api/rate-limits
- https://coolify.io/docs/core/automation/deploy-webhooks
- https://coolify.io/docs/core/instance-management/environment-variables
- https://coolify.io/docs/core/instance-management/update
- https://coolify.io/docs/core/backup-and-recovery/instance-backup
- https://coolify.io/docs/deploy-your-first-app
- https://coolify.io/docs/knowledge-base/nodejs-multi-core-scaling

Échec : `https://coolify.io/docs/core` (HTTP 404).

## Avertissements pour Koeda

- **PostgreSQL** : l'image par défaut est PostgreSQL 18 (`postgres:18-alpine`). Choisir explicitement 17 dans le sélecteur (18, 17, 16 proposés). Dossier de données : `/var/lib/postgresql/data` pour 17 et avant, `/var/lib/postgresql` pour 18 et après.
- **Hostinger** : aucune page dédiée ; pare-feu hPanel et image Docker Hostinger non vérifiés.
- **Environnements** et **monorepo** : pas de page dédiée (voir sections 4 et 13).

---

## 1. Installation sur le VPS

- Minimum : 2 cœurs, 2 Go de RAM, 10 Go libres ; amd64 ou arm64 (prévoir plus pour builds et applications).
- Ubuntu LTS (20.04, 22.04, 24.04) ; Debian, Red Hat, SUSE, Arch, Alpine aussi.
- Docker Engine du dépôt officiel ; retirer Docker installé via snap.

```sh
curl -fsSL https://cdn.coollabs.io/coolify/install.sh | bash
```

- Le script installe curl, wget, git, jq, openssl, Docker, prépare `/data/coolify`, génère la clé SSH et démarre Coolify. `--preview` / `--nightly` déconseillés en production.
- Accès : `http://<ip>:8000`. Le premier compte créé est administrateur ; fenêtre d'inscription de 10 minutes (sinon `docker restart coolify`).
- **À sauvegarder** : `/data/coolify/source/.env` (contient `APP_KEY`, indispensable).
- Compte admin sans inscription publique : `ROOT_USERNAME`, `ROOT_USER_EMAIL`, `ROOT_USER_PASSWORD` (8 caractères min., majuscule, minuscule, chiffre, symbole).
- Surcharges : `/data/coolify/source/docker-compose.custom.yml` (conservé lors des mises à jour).

## 2. Sécurité du serveur

### SSH

```ini
PubkeyAuthentication yes
PermitRootLogin prohibit-password
```

Puis `sshd -t` et redémarrage du service (`ssh` sous Debian/Ubuntu). Garder une session ouverte pendant le changement. Clé sans passphrase. Clé manuelle : `ssh-keygen -t ed25519` vers `/data/coolify/ssh/keys/`, ajout à `/root/.ssh/authorized_keys`, puis **Keys & Tokens > Private Keys**.

Non couvert : fail2ban, changement de port SSH, mises à jour automatiques de l'OS.

### Pare-feu
- Serveur Coolify : `22`, `80`, `443`, `8000` (dashboard par IP), `6001`, `6002` (temps réel et terminal par IP).
- Fermer `8000`, `6001`, `6002` une fois le domaine du dashboard fonctionnel.
- Restreindre SSH à des IP connues ; pare-feu du fournisseur recommandé.
- **Docker contourne UFW** : UFW seul ne protège pas les ports publiés par Docker (projet communautaire ufw-docker cité).
- Override possible pour lier 8000/6001/6002 à `127.0.0.1` (ex. `"127.0.0.1:${APP_PORT:-8000}:8080"`) ou les supprimer (`ports: !override []`).

## 3. Applications depuis GitHub

| Mode | Usage | Webhooks |
|---|---|---|
| Dépôt public | Sans identifiants | Manuels |
| Deploy key (SSH, lecture) | Un dépôt privé | Manuels |
| GitHub App | Accès restreint, événements PR | Automatiques |

**GitHub App (recommandée)** :
1. **Sources > New source > GitHub App** ; organisation vide pour un compte personnel ; « Pull request previews » si besoin ; « System wide » désactivé.
2. Webhook : URL de base (ex. `https://coolify.example.com`), sans `/webhooks`.
3. Permissions : contenu, métadonnées, e-mails (lecture) ; pull requests (lecture/écriture) pour les previews ; deployments (écriture, v4.7.0+).
4. « Register with GitHub », « Create GitHub App », « Install repositories » (« Only select repositories »).
5. **+ New > Private Repository (with GitHub App)** : serveur, source, dépôt, branche, **Build pack**, **Base directory**, port interne.

Installation manuelle (GitHub Enterprise) : webhook `https://<coolify>/webhooks/source/github/events`, App ID, Installation ID, Client ID, Client Secret, Webhook Secret, clé `.pem`.

Smart Scan : régler le **Base directory** avant le scan d'un monorepo.

## 4. Build packs et monorepo

- **Nixpacks** (détection automatique, `nixpacks.toml`), **Railpack** (bêta), **Static**, **Dockerfile**, **Docker Compose**, **Docker Image**.
- Build par défaut sur le serveur de déploiement ; un build server séparé est possible (image via registre).

**Nixpacks** : Base Directory (`/apps/api` pour un monorepo), Install/Build/Start Command, port interne.

**Dockerfile** : Base Directory = contexte ; Dockerfile Location relatif ; **Ports Exposes** ; écouter sur `0.0.0.0`. Pré-déploiement (dans l'ancien conteneur, ignoré au premier déploiement, un échec arrête) et post-déploiement (dans le nouveau). Secrets de build : **Docker BuildKit secrets**.

**Docker Compose** : Base Directory + Compose Location ; un domaine par service (`https://app.example.com:3000`) ; pas de `ports:` sauf nécessité ; `restart: unless-stopped` par défaut ; **pas de rolling updates**.

**Monorepo** (déduction de la doc) : une application Coolify par processus (app, admin, worker, realtime), chacune avec son Base Directory.

**Watch Paths** (**General > Build**), un motif par ligne, le dernier qui correspond l'emporte :

```sh
apps/api/**
packages/shared/**
!apps/api/**/*.md
```

- Ne filtrent que les événements Git ; pas le déploiement manuel ni le Deploy Webhook.
- Inclure les paquets partagés (`packages/**`) dans les watch paths de chaque app qui en dépend.

## 5. Déploiements

- **Auto deploy** (défaut) : push sur la branche configurée. Une application par branche (`main` production, `develop` préproduction).
- « Manual deployments only » possible.
- File : « Cancel when a newer push arrives » (défaut) ; build en cours : « Let the build finish » (défaut).

**Previews** : activées par application ; accès « Repository members only » (défaut) ; URL `{{pr_id}}.{{domain}}` (DNS wildcard requis) ; variables de preview séparées, sans identifiants de production ; suppression à la fermeture de la PR ; pas de rolling update.

**Rolling updates** (hors Compose) :
- Le nouveau conteneur démarre sans arrêter l'ancien ; avec health check, il doit être sain, sinon l'ancien est conservé.
- Désactivés par : port publié sur l'hôte, nom de conteneur fixe, IP fixe, preview.
- **Stop Grace Period** : 30 s par défaut (1 à 3600).
- L'application doit : signaler sa disponibilité, s'arrêter proprement sur SIGTERM, supporter deux versions simultanées (migrations, files, caches) et deux instances (planificateurs, consommateurs).
- Journal : « Rolling update started », « New container is healthy », « Rolling update completed ».

Un build raté ne remplace pas l'application en cours. Rollback vers les images précédentes (page non lue).

## 6. Variables d'environnement et secrets

| Réglage | Build | Conteneur |
|---|---|---|
| Build et runtime (défaut) | oui | oui |
| Build seulement | oui | non |
| Runtime seulement | non | oui |

- Un secret lu seulement au démarrage : « Not available during build ».
- Developer view (format `.env`) avec drapeaux :

```dotenv
# coolify: literal buildtime=false
DATABASE_URL=postgres://db:5432/app
```

- Multiline (clés, certificats) ; Literal pour garder les `$`.
- **Lock** : valeur illisible ensuite par l'UI et l'API.
- Variables partagées : `{{environment.NOM}}` ; secrets externes (Doppler, Infisical, Vault) non lus.
- Prédéfinies : `COOLIFY_FQDN`, `COOLIFY_URL`, `COOLIFY_BRANCH`, `COOLIFY_RESOURCE_UUID`, `COOLIFY_CONTAINER_NAME`, `SOURCE_COMMIT`, `PORT`, `HOST` (`0.0.0.0`).
- Nom : `[A-Za-z_][A-Za-z0-9_.]*`.
- Logs : « Hide all values » par défaut, masquage best effort.
- Changement de build : redéployer ; changement runtime : **Restart**.

## 7. Domaines et SSL

- Proxy Traefik par défaut (Caddy en option), conteneur `coolify-proxy`.
- Domaine `https://` : certificat automatique si DNS pointé, ports 80/443 ouverts.
- Formats : `https://app.example.com`, `https://app.example.com:3000` (port interne), `https://example.com/api` (préfixe retiré par défaut ; **Keep paths as-is** sinon).
- Redirect HTTP → HTTPS, www/non-www, Noindex disponibles.
- Un domaine par ressource ; le dashboard a son propre domaine.
- DNS : `A` vers l'IP du serveur ; `*` ne couvre pas l'apex. Vérifier avec `dig +short app.example.com A`.
- sslip.io : rester en `http://`.
- Let's Encrypt détaillé, certificats wildcard : pages non lues.

## 8. PostgreSQL privé

- **New Resource > Databases > PostgreSQL** > serveur > destination (réseau Docker) > **version 17** > **Start**.
- Défauts : port interne `5432`, utilisateur `postgres`, base `postgres`, mot de passe généré, volume persistant, health check.

```sh
postgres://<username>:<password>@<database-container>:5432/<database>
```

- Copier « Postgres URL (internal) » ; l'application doit être sur la **même destination Docker**.
- **Aucun accès public par défaut.** Ne pas activer « Port mappings » ni « Public through TCP proxy ».
- Configuration : Initialization scripts (`/docker-entrypoint-initdb.d/`, uniquement sur répertoire vide — utile pour les rôles `koeda_*`), Custom `postgresql.conf` (Coolify ajoute `listen_addresses = '*'` si absent), Healthcheck.
- Changer utilisateur ou mot de passe dans PostgreSQL : le refléter dans Coolify (sinon URL et sauvegardes échouent).
- SSL : modes `allow`, `prefer`, `require` (défaut), `verify-ca`, `verify-full` ; CA Coolify `/data/coolify/ssl/coolify-ca.crt`.

## 9. Sauvegardes S3 et restauration

**Stockage S3** : **Storage > New storage** > S3 (bucket existant). Fournisseurs cités : AWS S3, Cloudflare R2, Backblaze B2, Scaleway, Hetzner, Wasabi, MinIO… Hostinger : non mentionné.

**Planification** : base > **Backups** > **+ Add** > cron ou `daily`… (fuseau du serveur).
- Base arrêtée : sauvegarde ignorée.
- All databases (`pg_dumpall` gzip) ou Specific (`pg_dump --format=custom`).
- Rétention locale (nombre, jours, Go) ; fichiers dans `/data/coolify/backups`.
- Onglet **S3 storage** > **Enable S3** ; « Delete after S3 upload » possible.
- **Back up now** pour tester ; notification au premier échec.
- Supprimer la base ne supprime pas les sauvegardes sauf case cochée.

**Restauration** : **Backups** > **Import backup** (fichier ou stockage S3) ; formats SQL, custom, tar, dumpall ; gzip, bz2, xz, zip ; exécutée dans une transaction. Arrêter les écritures et sauvegarder la cible avant. Tester régulièrement : une sauvegarde réussie prouve seulement que le fichier existe.

API : `POST /databases/{uuid}/imports`, `GET /databases/{uuid}/imports/{activity_id}`.

**Sauvegarde de l'instance Coolify** : distincte, n'inclut pas les bases applicatives ; sauvegarder `APP_KEY` à part.

## 10. Tâches planifiées

- Application > **Scheduled Tasks** > **+ Add** ; commande exécutée dans le conteneur (`sh -c`), sans `docker exec`.
- Timeout 60 à 36000 s (défaut 300). Conteneur arrêté : exécution ignorée.
- Pour Koeda, les tâches métier restent dans pg-boss (`apps/worker`) ; les tâches Coolify servent à la maintenance.

## 11. Health checks

- Type **HTTP** (`curl` ou `wget` requis dans le conteneur ; hôte `localhost`, chemin ex. `/health` ; 2xx/3xx passent) ou **CMD** (sans opérateurs shell).
- Réglages : Interval, Timeout, Retries, Start period.
- Traefik retire les conteneurs unhealthy du routage (404 ou « No available server » si tous le sont).
- Worker sans port HTTP : health check CMD sur un script.

## 12. Ressources

- CPU : limit (`0` = illimité), set, weight (1024).
- Mémoire : reservation, limit, swap (`256m`, `1g`). Limite trop basse = OOM.
- Node.js mono-cœur : PM2 cluster ou `node:cluster` ; attention à l'état en mémoire et aux WebSockets répartis (sticky sessions ou pub/sub).
- Mémoire de l'instance Coolify réglable dans `docker-compose.custom.yml`.

## 13. Environnements

- Pas de page dédiée. Une ressource se crée dans un projet et un environnement (`environment_name: "production"` dans l'API). Préproduction : second environnement du même projet ou serveur séparé (à valider dans l'interface).

## 14. API

- Base : `https://<domaine-coolify>/api/v1` ; santé : `/api/health`.
- Activer : **Settings > Advanced > API access** ; liste blanche d'IP.
- Jetons : **Keys & Tokens > API Tokens** ; expiration ; permissions `read`, `read:sensitive`, `write`, `delete`, `deploy`, `root` ; portée par projet possible.

```sh
curl --fail-with-body \
  --header "Authorization: Bearer $COOLIFY_TOKEN" \
  "$COOLIFY_URL/api/v1/team"
```

- Limites : 200 requêtes/minute ; 30 échecs/minute puis blocage ; `429` avec `Retry-After`.

**Deploy Webhook (CI)** : jeton `deploy` seul.

```sh
curl --request POST "$COOLIFY_DEPLOY_WEBHOOK" \
  --header "Authorization: Bearer $COOLIFY_TOKEN"
```

- URL : `https://<domaine>/api/v1/deploy?uuid=<uuid>&force=false` ; options `tag`, `force`, `pr`, `cancel_previous`. `GET` renvoie 405.

## 15. Mises à jour de Coolify

- Concerne le plan de contrôle, pas les applications.
- Avant : sauvegarde d'instance (**Settings > Backup**, quotidienne par défaut), noter `APP_KEY` (`grep '^APP_KEY=' /data/coolify/source/.env`), lire les notes de version.
- Canaux : Stable (défaut), Preview, Nightly.
- Automatique : **Settings > Updates > Automatic updates**.
- Manuelle :

```sh
curl -fsSL https://cdn.coollabs.io/coolify/upgrade.sh | bash -s 4.3.23
```

(remplacer par la version voulue ; ne jamais relancer `install.sh` pour une mise à jour).
- Modifier `.env` de l'instance : recréer le conteneur (`docker compose ... up -d --no-deps --force-recreate coolify`), `docker restart` ne suffit pas.

## 16. Non trouvé ou non vérifié

- Pages Hostinger ; stockage S3 Hostinger.
- Environnements production/préproduction (pas de page).
- Raccordement d'une application non Compose au réseau de PostgreSQL (seul « même destination » est indiqué).
- WebSocket via Traefik (pas de page dédiée).
- Worker sans domaine.
- Let's Encrypt détaillé, certificats wildcard.
- Durcissement SSH avancé.
- Guide « zero downtime » (annoncé, non publié).
- Liste complète des endpoints API.
