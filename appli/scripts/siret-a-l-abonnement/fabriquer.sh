#!/usr/bin/env bash
# Refait la planche de bout en bout, sur une base de démonstration fraîche
# (`npm run db:seed` sous le rôle propriétaire), le serveur lancé avec le
# paiement branché (une clé factice : `ATLAS_PAIEMENT_CLE=sk_test_planche
# ATLAS_URL_PUBLIQUE=http://localhost:3000 npm run dev`).
#   bash appli/scripts/siret-a-l-abonnement/fabriquer.sh <dossier de travail>
set -euo pipefail
D="${1:?dossier de travail}"; mkdir -p "$D"
ICI="$(cd "$(dirname "$0")" && pwd)"; RACINE="$(cd "$ICI/../../.." && pwd)"
cd "$RACINE"
export ATLAS_ADRESSE="${ATLAS_ADRESSE:-http://localhost:3000}"
npx tsx "$ICI/poser-le-cas.mjs" carte
node "$ICI/figer.mjs" "$D" carte
npx tsx "$ICI/poser-le-cas.mjs" essai
node "$ICI/figer.mjs" "$D" essai
node "$ICI/composer.mjs" "$D"
