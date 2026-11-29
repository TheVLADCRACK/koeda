#!/bin/sh
# Base locale uniquement (docker compose). En production, les rôles sont créés par l'opérateur.
set -eu
psql -v ON_ERROR_STOP=1 -U postgres \
  -v owner_pw="$KOEDA_OWNER_PASSWORD" -v app_pw="$KOEDA_APP_PASSWORD" -v worker_pw="$KOEDA_WORKER_PASSWORD" -v admin_pw="$KOEDA_ADMIN_PASSWORD" <<'SQL'
CREATE ROLE koeda_owner  LOGIN PASSWORD :'owner_pw'  NOSUPERUSER NOCREATEROLE NOBYPASSRLS;
CREATE ROLE koeda_app    LOGIN PASSWORD :'app_pw'    NOSUPERUSER NOCREATEROLE NOCREATEDB NOBYPASSRLS;
CREATE ROLE koeda_worker LOGIN PASSWORD :'worker_pw' NOSUPERUSER NOCREATEROLE NOCREATEDB NOBYPASSRLS;
CREATE ROLE koeda_admin_ops LOGIN PASSWORD :'admin_pw' NOSUPERUSER NOCREATEROLE NOCREATEDB NOBYPASSRLS;
CREATE DATABASE koeda OWNER koeda_owner;
REVOKE ALL ON DATABASE koeda FROM PUBLIC;
GRANT CONNECT ON DATABASE koeda TO koeda_app, koeda_worker, koeda_admin_ops;
SQL
