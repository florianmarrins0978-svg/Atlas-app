#!/usr/bin/env bash
# Refait la planche de bout en bout, sur une base de démonstration fraîche
# (`npm run db:seed`), le serveur lancé (`npm run dev`, port de l'atelier).
#   bash appli/scripts/societe-sans-pastille/fabriquer.sh <dossier de travail>
set -euo pipefail
D="${1:?dossier de travail}"; mkdir -p "$D"
ICI="$(cd "$(dirname "$0")" && pwd)"; RACINE="$(cd "$ICI/../../.." && pwd)"
cd "$RACINE"
IDS="$(npx tsx "$ICI/poser-le-cas.mjs" | tail -1)"
C="$(node -e "console.log(JSON.parse(process.argv[1]).client)" "$IDS")"
K="$(node -e "console.log(JSON.parse(process.argv[1]).college)" "$IDS")"
ATLAS_ADRESSE="${ATLAS_ADRESSE:-http://localhost:3000}" node "$ICI/figer.mjs" "$D" "$C" "$K"
node "$ICI/composer.mjs" "$D"
