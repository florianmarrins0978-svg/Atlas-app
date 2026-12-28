#!/usr/bin/env bash
# Refait la planche de bout en bout, sur la base de démonstration
# (`npm run db:seed` sous le rôle propriétaire), le serveur lancé avec le compte
# de démonstration pour éditeur (`ATLAS_EDITEUR_EMAIL=demo@atlas.local npm run dev`).
#   bash appli/scripts/factures-cause/fabriquer.sh <dossier de travail>
set -euo pipefail
D="${1:?dossier de travail}"; mkdir -p "$D"
ICI="$(cd "$(dirname "$0")" && pwd)"; RACINE="$(cd "$ICI/../../.." && pwd)"
cd "$RACINE"
export ATLAS_ADRESSE="${ATLAS_ADRESSE:-http://localhost:3000}"
node "$ICI/figer.mjs" "$D"
node "$ICI/composer.mjs" "$D"
