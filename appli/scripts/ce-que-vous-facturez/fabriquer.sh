#!/usr/bin/env bash
# Refait les deux planches de bout en bout, sur une base de démonstration
# fraîche (`npm run db:seed`), le serveur lancé (`npm run dev`, port 3000).
#   bash appli/scripts/ce-que-vous-facturez/fabriquer.sh <dossier de travail>
set -euo pipefail
D="${1:?dossier de travail}"; mkdir -p "$D"
ICI="$(cd "$(dirname "$0")" && pwd)"; RACINE="$(cd "$ICI/../../.." && pwd)"
cd "$RACINE"
IDS="$(npx tsx "$ICI/poser-le-cas.mjs" | tail -1)"
T="$(node -e "console.log(JSON.parse(process.argv[1]).chantierTardifs)" "$IDS")"
L="$(node -e "console.log(JSON.parse(process.argv[1]).chantierLemoine)" "$IDS")"
ATLAS_ADRESSE="${ATLAS_ADRESSE:-http://localhost:3000}" node "$ICI/figer.mjs" "$D" "$T" "$L"
# Le papier d'aujourd'hui, puis le proposé : le même moteur, le correctif posé le temps du rendu.
npx tsx "$ICI/papier.mjs" "$T" "$D/aujourdhui.pdf"
git apply "$ICI/papier-propose.diff"
trap 'git apply -R "$ICI/papier-propose.diff"' EXIT
PLANCHE_CATEGORIE="Prestations de services" npx tsx "$ICI/papier.mjs" "$T" "$D/prop.pdf"
PLANCHE_CATEGORIE="Livraisons de biens et prestations de services" npx tsx "$ICI/papier.mjs" "$T" "$D/deux.pdf"
git apply -R "$ICI/papier-propose.diff"; trap - EXIT
for n in aujourdhui prop deux; do
  pdftoppm -r 220 -png -f 1 -l 1 "$D/$n.pdf" "$D/hd-$n"
  convert "$D/hd-$n-1.png" -crop 605x285+1140+100 +repage "$D/z-ref-$n.png"
  convert "$D/hd-$n-1.png" -crop 910x310+80+1540 +repage "$D/z-pied-$n.png"
  convert "$D/hd-$n-1.png" -quality 72 "$D/page-$n.jpg"
done
node "$ICI/composer.mjs" "$D"
node "$ICI/composer-devis.mjs" "$D"
