# syntax=docker/dockerfile:1.7
# Images de production Koeda (Coolify, docker-compose.coolify.yml). Une cible par processus :
#   app (back-office, espace partenaire, API) · admin (console) · worker (pg-boss) · migrate (rôles, migrations, une fois)
# Chaque cible part d'un dépôt élagué (turbo prune) : seuls le paquet et ses dépendances internes sont copiés.
ARG NODE=node:24-alpine

FROM ${NODE} AS base
RUN apk add --no-cache libc6-compat
ENV NEXT_TELEMETRY_DISABLED=1 NPM_CONFIG_UPDATE_NOTIFIER=false NPM_CONFIG_FUND=false
WORKDIR /repo

FROM base AS prune
ARG PKG
COPY . .
RUN npx --yes turbo@2.11.13 prune "@koeda/${PKG}" --docker

# Dépendances sans scripts d'installation (chaîne d'approvisionnement) ; le cache npm est gardé entre deux builds.
FROM base AS deps
COPY --from=prune /repo/out/json/ .
RUN --mount=type=cache,target=/root/.npm npm ci --ignore-scripts

FROM deps AS build
ARG PKG
COPY --from=prune /repo/out/full/ .
RUN npx turbo run build --filter="@koeda/${PKG}"

FROM base AS prod-deps
COPY --from=prune /repo/out/json/ .
RUN --mount=type=cache,target=/root/.npm npm ci --omit=dev --ignore-scripts

# --- Applications Next.js (sortie « standalone ») -----------------------------------------------
FROM ${NODE} AS next
ARG PKG
ENV NODE_ENV=production HOSTNAME=0.0.0.0 NEXT_TELEMETRY_DISABLED=1
WORKDIR /srv
RUN addgroup -S koeda && adduser -S -G koeda koeda
COPY --from=build --chown=koeda:koeda /repo/apps/${PKG}/.next/standalone ./
COPY --from=build --chown=koeda:koeda /repo/apps/${PKG}/.next/static ./apps/${PKG}/.next/static
COPY --from=build --chown=koeda:koeda /repo/apps/${PKG}/public ./apps/${PKG}/public
USER koeda

FROM next AS app
ENV PORT=3000
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD wget -qO- http://127.0.0.1:3000/api/health >/dev/null || exit 1
CMD ["node", "apps/app/server.js"]

FROM next AS admin
# Création d'un administrateur depuis le terminal Coolify du service : node apps/admin/scripts/create-admin.ts e-mail "Nom" super_admin
COPY --from=build --chown=koeda:koeda /repo/apps/admin/scripts ./apps/admin/scripts
ENV PORT=3001
EXPOSE 3001
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD wget -qO- http://127.0.0.1:3001/login >/dev/null || exit 1
CMD ["node", "apps/admin/server.js"]

# --- Processus Node sans build (TypeScript exécuté directement par Node 24) -------------------------
FROM ${NODE} AS node-run
ENV NODE_ENV=production
WORKDIR /srv
RUN addgroup -S koeda && adduser -S -G koeda koeda
COPY --from=prod-deps --chown=koeda:koeda /repo/ ./
COPY --from=prune --chown=koeda:koeda /repo/out/full/ ./
USER koeda

FROM node-run AS worker
CMD ["node", "apps/worker/src/index.ts"]

FROM node-run AS migrate
CMD ["sh", "-c", "node packages/db/src/bootstrap.ts && node packages/db/src/migrate.ts"]
