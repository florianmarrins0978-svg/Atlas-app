#!/usr/bin/env bash
# Refait la planche `appli/soignee/siret-remplit-la-fiche-client.html` de bout
# en bout, sur la base de démonstration (`npm run db:seed`), le serveur lancé
# (`npm run dev`) :
#   bash appli/scripts/siret-remplit-la-fiche-client/fabriquer.sh <dossier de travail>
set -euo pipefail
D="${1:?dossier de travail}"; mkdir -p "$D"
ICI="$(cd "$(dirname "$0")" && pwd)"; RACINE="$(cd "$ICI/../../.." && pwd)"
cd "$RACINE"
export ATLAS_ADRESSE="${ATLAS_ADRESSE:-http://localhost:3000}"
node "$ICI/figer.mjs" "$D/fige.json"
node "$ICI/composer.mjs" "$D/fige.json" "$RACINE/appli/soignee/siret-remplit-la-fiche-client.html"
