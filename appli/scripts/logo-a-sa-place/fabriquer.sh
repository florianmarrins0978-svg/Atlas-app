#!/usr/bin/env bash
# Refait la planche « Le logo à sa place » de bout en bout, sans serveur ni base
# (rien ici ne demande son « oui », `CLAUDE.md` §5) :
#   1. le logo inventé d'Atelier Démo, en PNG ;
#   2. le vrai devis, rendu par la fabrique du PDF, sans logo et avec ;
#   3. sa première page en image (3 pixels par point) ;
#   4. la planche, posée sur l'écran « L'allure de mes devis » figé dans la
#      visite guidée (`appli/visite-guidee.html`, figé sur l'appli le 7 décembre).
#
# Usage : bash appli/scripts/logo-a-sa-place/fabriquer.sh [dossier de travail]
set -euo pipefail
ICI="$(cd "$(dirname "$0")" && pwd)"
RACINE="$(cd "$ICI/../../.." && pwd)"
D="${1:-$(mktemp -d)}"
mkdir -p "$D"
cd "$RACINE"
node "$ICI/logo-en-png.mjs" "$ICI/logo-demo.svg" "$D/logo.png"
npx tsx "$ICI/rendre.ts" "$D/logo.png" "$D"
pdftocairo -png -r 216 -f 1 -l 1 -singlefile "$D/sans-logo.pdf" "$D/sans-logo"
pdftocairo -png -r 216 -f 1 -l 1 -singlefile "$D/avec-logo.pdf" "$D/avec-logo"
node "$ICI/composer.mjs" "$D" appli/logo-a-sa-place.html
