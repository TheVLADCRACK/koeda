# Déploiement de Koeda (VPS vierge, Coolify)

Cible : un VPS **Ubuntu 24.04, 2 vCPU**, Coolify, PostgreSQL 17 privé, Cloudflare devant.
Domaines : `app.koeda.nerix.site` (back-office, espace partenaire, API) et `admin.koeda.nerix.site` (console).
Le site public (`apps/site`) est déployé à part (Hostinger) et n'est pas concerné ici.

| Fichier | Rôle |
|---|---|
| `deploy/server-setup.sh` | Prépare le serveur vierge (SSH, pare-feu, fail2ban, mises à jour, échange) puis installe Coolify |
| `deploy/gen-secrets.sh` | Génère mots de passe et secrets de production (affichés une fois) |
| `Dockerfile` | Une cible par processus : `app`, `admin`, `worker`, `migrate` |
| `docker-compose.coolify.yml` | La pile Coolify : `migrate` (une fois) puis `app`, `admin`, `worker` |

## 1. Cloudflare (DNS)

1. Ajouter le domaine `nerix.site` à Cloudflare (ou vérifier qu'il y est).
2. Enregistrements **A** vers l'IP du VPS, **proxy activé (nuage orange)** : `app.koeda`, `admin.koeda`.
   Enregistrement **A** `coolify.koeda` vers la même IP, **proxy activé** (tableau de bord).
3. SSL/TLS : mode **Full (strict)** ; « Always Use HTTPS » activé ; règle WAF facultative : défi sur `admin.koeda` hors de vos pays.

## 2. Serveur (une fois)

Depuis votre poste, avec votre clé publique et votre IP fixe :

```bash
scp deploy/server-setup.sh root@<ip-du-vps>:/root/
```

```bash
ssh root@<ip-du-vps> 'ADMIN_USER=koeda SSH_PUBKEY="$(cat ~/.ssh/id_ed25519.pub)" ADMIN_IP=<votre-ip> bash /root/server-setup.sh'
```

Attention : la variable `SSH_PUBKEY` est lue sur le serveur ; collez la clé entre guillemets si besoin. Gardez la session root ouverte jusqu'à avoir vérifié `ssh koeda@<ip>`.

Puis, depuis votre IP : `http://<ip-du-vps>:8000`, créer **tout de suite** le compte administrateur Coolify, et sauvegarder `/data/coolify/source/.env` hors du serveur.
Dans Coolify : **Settings › Instance domain** = `https://coolify.koeda.nerix.site` ; une fois ce domaine joignable, les ports 8000, 6001 et 6002 restent fermés à tous sauf votre IP (déjà fait par le script).

## 3. Base de données

1. **+ New › Database › PostgreSQL**, version **17** (pas la version par défaut), même serveur et même destination que l'application.
2. Ne **pas** activer « Make it publicly available ». Démarrer.
3. Copier **Postgres URL (internal)** : c'est `POSTGRES_ADMIN_URL` (utilisateur `postgres`). Noter le nom d'hôte interne (ex. `abc123…`).
4. **Backups** : stockage S3 (Neon Object Storage : **Storage › New › S3**, clés du bucket), planification `0 3 * * *`, base `koeda` ; rétention locale 7 ; puis **Back up now** et une **restauration test** sur une base temporaire.

## 4. Application (pile Docker Compose)

1. **Sources** : GitHub App (dépôt privé, « Only select repositories »).
2. **+ New › Private Repository (GitHub App)** › branche `main` › build pack **Docker Compose** › Base directory `/` › Docker Compose location `/docker-compose.coolify.yml`.
3. Cocher **Connect to Predefined Network** (pour joindre la base).
4. **Domains** : service `app` → `https://app.koeda.nerix.site:3000` ; service `admin` → `https://admin.koeda.nerix.site:3001`. Aucun domaine pour `worker` ni `migrate`.
5. **Environment Variables** : coller la sortie de

   ```bash
   bash deploy/gen-secrets.sh <hôte-interne-de-la-base>
   ```

   puis ajouter :

   | Variable | Valeur |
   |---|---|
   | `POSTGRES_ADMIN_URL` | Postgres URL (internal) de l'étape 3 |
   | `BETTER_AUTH_URL` | `https://app.koeda.nerix.site` |
   | `ADMIN_AUTH_URL` | `https://admin.koeda.nerix.site` |
   | `TURNSTILE_SECRET_KEY`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | clés **de production** Cloudflare Turnstile (les clés de test sont refusées) |
   | `PUBLIC_SITE_URL` | adresse du site public |
   | `KPAY_API_KEY`, `KPAY_SECRET_KEY`, `KPAY_WEBHOOK_SECRET` | clés KPay **live** |
   | `SASPAY_API_KEY` (`sk_live_…`), `SASPAY_WEBHOOK_SECRET`, `SASPAY_CUSTOMER_EMAIL` | SasPay, relais de KPay |
   | `VAPID_*`, `GOOGLE_*`, `APPLE_*`, `SITE_CONVERSION_*` | facultatifs |

   Toutes ces variables sont des **secrets** : décocher « Build variable » (aucune n'est nécessaire au build).
6. **Deploy**. Ordre automatique : `migrate` crée rôles et base si besoin, applique migrations et droits, s'arrête ; puis `app` et `admin` démarrent (health checks `/api/health` et `/login`), puis `worker`.
7. Premier administrateur de la console : Coolify › service **admin** › **Terminal**, puis

   ```bash
   node apps/admin/scripts/create-admin.ts vous@domaine "Prénom Nom" super_admin
   ```

   Le mot de passe est demandé dans le terminal (12 caractères au moins), jamais en argument.

## 5. Prestataires

- **KPay** : URL de webhook `https://app.koeda.nerix.site/api/kpay/webhook` ; retour carte `/paiement/retour` (déjà déclarés sur `koeda.nerix.site` : à remplacer par `app.koeda.nerix.site`).
- **SasPay** (tableau de bord › Webhooks) : URL `https://app.koeda.nerix.site/api/saspay/webhook`, événement `transaction.success` ; copier le secret affiché une seule fois dans `SASPAY_WEBHOOK_SECRET`.
- **Cloudflare Turnstile** : domaines `app.koeda.nerix.site`.

## 6. Vérifications après le premier déploiement

- `https://app.koeda.nerix.site/api/health` répond 200 ; inscription d'une agence de test, puis suppression depuis la console.
- Console › Monitoring : services mesurés après 2 minutes (worker) ; Pilotage technique : tâches « Contrôle des paiements » réussies.
- Coolify › base › Backups : une sauvegarde présente dans le bucket.
- `ssh root@<ip>` par mot de passe refusé ; `curl http://<ip>:8000` depuis une autre IP : refusé.

## 7. Mises à jour

Un `git push` sur `main` redéploie la pile (le service `migrate` rejoue migrations et droits, idempotents). Pas de mise à jour sans coupure avec Docker Compose : quelques secondes d'indisponibilité, à faire hors des heures de livraison.

## Reste à faire avant l'ouverture

- Envoi des e-mails (SendPulse) : sans lui, les codes de connexion de la console et les codes de suppression ne partent pas en production (refus explicite).
- App livreur : `VITE_API_URL=https://app.koeda.nerix.site` au build de l'APK.
