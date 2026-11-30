#!/usr/bin/env bash
# Génère les mots de passe et secrets de production, à coller dans Coolify (onglet Environment Variables).
# Affichés une seule fois, jamais écrits sur le disque. Usage : bash deploy/gen-secrets.sh <hôte-postgres-interne>
set -euo pipefail
DB_HOST="${1:?Usage : bash deploy/gen-secrets.sh <nom interne de la base Coolify>}"
r() { openssl rand -hex 24; }
OWNER=$(r) APP=$(r) WORKER=$(r) ADMIN=$(r)
cat <<END
KOEDA_OWNER_PASSWORD=$OWNER
KOEDA_APP_PASSWORD=$APP
KOEDA_WORKER_PASSWORD=$WORKER
KOEDA_ADMIN_PASSWORD=$ADMIN
MIGRATION_DATABASE_URL=postgresql://koeda_owner:$OWNER@$DB_HOST:5432/koeda
DATABASE_URL=postgresql://koeda_app:$APP@$DB_HOST:5432/koeda
WORKER_DATABASE_URL=postgresql://koeda_worker:$WORKER@$DB_HOST:5432/koeda
ADMIN_DATABASE_URL=postgresql://koeda_admin_ops:$ADMIN@$DB_HOST:5432/koeda
BETTER_AUTH_SECRET=$(openssl rand -hex 32)
ADMIN_AUTH_SECRET=$(openssl rand -hex 32)
WORKER_SECRET=$(openssl rand -hex 32)
END
echo "# POSTGRES_ADMIN_URL : copier « Postgres URL (internal) » de la base Coolify (utilisateur postgres)." >&2
