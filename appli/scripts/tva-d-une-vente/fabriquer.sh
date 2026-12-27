#!/usr/bin/env bash
# Refait la planche `appli/soignee/tva-d-une-vente.html`, sur une base de
# démonstration fraîche (`npm run db:seed`), le serveur lancé (`npm run dev`,
# port 3000) sur un code qui porte « Vous facturez » : le lot du 27 décembre
# 2026 (`docs/lot-ce-que-vous-facturez.md`).
#   bash appli/scripts/tva-d-une-vente/fabriquer.sh <dossier de travail>
set -euo pipefail
D="${1:?dossier de travail}"; mkdir -p "$D"
ICI="$(cd "$(dirname "$0")" && pwd)"; RACINE="$(cd "$ICI/../../.." && pwd)"
cd "$RACINE"
ATLAS_ADRESSE="${ATLAS_ADRESSE:-http://localhost:3000}" node "$ICI/figer.mjs" "$D"
node "$ICI/composer.mjs" "$D"
