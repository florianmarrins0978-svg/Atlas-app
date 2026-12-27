# Image de Cause pour l'hébergement Scaleway (conteneur Serverless, port 3000).
#
# Trois étapes : les dépendances, la construction, l'image servie. Seule la
# dernière part sur le registre ; les deux premières restent sur la machine
# qui bâtit, avec leurs outils de développement.
#
# **Pourquoi `next start` et non la sortie `standalone` de Next.js.**
# `standalone` ne copie que les fichiers que son traçage voit importer. Or
# l'appli LIT des fichiers par un chemin calculé à l'exécution : les polices et
# le profil de couleur des PDF (`src/server/pdf/polices`, `srgb.icc`), les
# photos de `public/` pour le plan d'arrosage, et `drizzle/` pour dire si la
# base est en retard. Le traçage ne les voit pas ; l'image démarrerait, et la
# première facture en PDF tomberait chez un client. Elle demandait aussi de
# toucher `next.config.ts`, que le banc partage. L'image est plus lourde, et
# elle sert exactement ce que le banc sert.
#
# Aucun secret n'entre ici : ils sont posés sur le conteneur Scaleway, jamais
# dans l'image (le dépôt est public, l'image aussi lisible que lui).

ARG NODE_IMAGE=node:22-bookworm-slim

# ── 1. Les dépendances, complètes : la construction a besoin de TypeScript ──
FROM ${NODE_IMAGE} AS dependances
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# ── 2. La construction ──────────────────────────────────────────────────────
FROM ${NODE_IMAGE} AS construction
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=dependances /app/node_modules ./node_modules
COPY . .
# `next build` collecte les données des pages, donc instancie la configuration,
# et `env.ts` refuse en production ce qui manque. Ces valeurs sont FACTICES,
# reprises de l'étape « Build de production » de `.github/workflows/ci.yml` :
# aucun appel réseau n'a lieu pendant la construction, et elles ne quittent pas
# cette étape (posées sur la seule commande, l'image servie ne les voit pas).
RUN DATABASE_URL=postgresql://construction:factice@127.0.0.1:1/construction \
    AUTH_SECRET=construction-factice-jamais-servie-000000000000 \
    CRON_SECRET=construction-factice-000000 \
    STORAGE_PROVIDER=s3 \
    STORAGE_S3_BUCKET=construction-factice \
    STORAGE_S3_ACCESS_KEY_ID=construction-factice \
    STORAGE_S3_SECRET_ACCESS_KEY=construction-factice \
    LLM_PROVIDER=anthropic \
    ANTHROPIC_API_KEY=construction-factice \
    TRANSCRIPTION_PROVIDER=openai \
    OPENAI_API_KEY=construction-factice \
    NODE_ENV=production \
    npm run build
# Avant la copie dans l'image servie, s'en vont les dépendances de
# développement et le cache de construction (près de 400 Mo, jamais relu par
# `next start`).
RUN npm prune --omit=dev --no-audit --no-fund && rm -rf .next/cache

# ── 3 bis. Le migrateur (`--target migrateur`) ──────────────────────────────
# Une seconde image, du MÊME commit que l'appli : les migrations jouées sont
# exactement celles du code qui sera servi. Elle tourne dans le réseau privé de
# la base, seule à porter le mot de passe `atlas_owner` (voir
# `scripts/serveur-migrations.mjs`). Elle garde `tsx` : c'est `npm run
# db:migrate`, le geste d'aujourd'hui, qu'elle joue.
FROM ${NODE_IMAGE} AS migrateur
WORKDIR /app
ENV NODE_ENV=production PORT=8080
COPY --from=dependances --chown=node:node /app/node_modules ./node_modules
COPY --chown=node:node package.json ./
COPY --chown=node:node drizzle ./drizzle
COPY --chown=node:node src/server/documents-legaux ./src/server/documents-legaux
COPY --chown=node:node scripts/run-migrations.ts scripts/serveur-migrations.mjs scripts/_amorcer-base.mjs scripts/_attendre-base.mjs ./scripts/
USER node
EXPOSE 8080
CMD ["node", "scripts/serveur-migrations.mjs"]

# ── 3 ter. La copie horaire (`--target sauvegarde`) ─────────────────────────
# Le serveur de la copie horaire de la base (`scripts/serveur-sauvegarde.mjs`),
# dans le réseau privé, sous `atlas_sauvegarde`. Il lui faut `pg_dump` et
# `psql` de la MÊME version majeure que la base, ou plus : un `pg_dump` plus
# ancien refuse de copier une base plus récente. La base de production est en
# PostgreSQL 17, et Debian 13 (trixie) livre le client 17 : l'image part donc
# de la variante trixie de Node, sans dépôt tiers. La construction s'arrête si
# la version descend sous 17, ou si manque un outil que les contrôles de la
# copie appellent : sans lui, chaque copie serait refusée, et on ne le verrait
# qu'au guetteur, trois heures plus tard.
FROM node:22-trixie-slim AS sauvegarde
RUN apt-get update \
 && apt-get install -y --no-install-recommends postgresql-client ca-certificates \
 && rm -rf /var/lib/apt/lists/* \
 && test "$(pg_dump --version | sed -E 's/[^0-9]*([0-9]+).*/\1/')" -ge 17 \
 && for outil in psql awk join sort cut fold mktemp grep sed tr wc head; do command -v "$outil" > /dev/null || { echo "outil absent de l'image : $outil" >&2; exit 1; }; done
WORKDIR /app
ENV NODE_ENV=production PORT=8080
COPY --from=dependances --chown=node:node /app/node_modules ./node_modules
COPY --chown=node:node package.json ./
COPY --chown=node:node scripts/serveur-sauvegarde.mjs scripts/_attendre-base.mjs scripts/_copier-base.sh scripts/_compter-lignes-sauvegarde.sh ./scripts/
USER node
EXPOSE 8080
CMD ["node", "scripts/serveur-sauvegarde.mjs"]

# ── 3. L'image servie (la cible par défaut) ─────────────────────────────────
FROM ${NODE_IMAGE} AS execution
WORKDIR /app

# La version servie, au format du banc (« date, commit, branche ») : l'écran
# Réglages et /api/health/banc la lisent, et le déploiement vérifie par elle
# que l'adresse publique sert bien le commit qu'il vient de pousser.
ARG ATLAS_VERSION=inconnue
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    ATLAS_VERSION=${ATLAS_VERSION}

# `node` existe déjà dans l'image de base (uid 1000), sans droit d'administrateur.
COPY --from=construction --chown=node:node /app/package.json /app/package-lock.json ./
COPY --from=construction --chown=node:node /app/node_modules ./node_modules
COPY --from=construction --chown=node:node /app/.next ./.next
COPY --from=construction --chown=node:node /app/public ./public
COPY --from=construction --chown=node:node /app/src ./src
COPY --from=construction --chown=node:node /app/drizzle ./drizzle
COPY --from=construction --chown=node:node /app/next.config.ts /app/instrumentation.ts /app/sentry.server.config.ts /app/tsconfig.json ./
# `next start` transpile `next.config.ts` en démarrant, avec ce qu'il importe.
# Sans ce fichier, le conteneur mourait sur « Cannot find module
# './scripts/_types-perimes' » et chaque déploiement était remis à l'image
# d'avant (15 et 16 décembre 2026). `scripts/test-image-complete.ts` réclame
# désormais tout ce que le démarrage d'une image lit en source.
COPY --from=construction --chown=node:node /app/scripts/_types-perimes.ts ./scripts/

USER node
EXPOSE 3000

# `node` directement plutôt que `npm start` : le signal d'arrêt de Scaleway
# arrive au serveur, qui termine ses requêtes au lieu d'être coupé net.
CMD ["node", "node_modules/next/dist/bin/next", "start", "-p", "3000", "-H", "0.0.0.0"]
