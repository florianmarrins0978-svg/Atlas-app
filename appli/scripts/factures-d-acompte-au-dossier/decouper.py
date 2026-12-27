# Les morceaux des PDF de `exemple.ts` que montre la planche
# `appli/soignee/factures-d-acompte-au-dossier.html` : le sommaire de la
# première page, et le registre des ventes de la deuxième, coupé sous sa
# dernière ligne écrite. Les bornes du haut sont en points du PDF.
# Usage (le dossier de `exemple.ts`) :
#   for v in <dossier>/*.pdf; do pdftoppm -r 200 -png $v ${v%.pdf}; done
#   python3 appli/scripts/factures-d-acompte-au-dossier/decouper.py <dossier>
import os
import sys
from functools import partial

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from _coupe_du_papier import coupe as coupe_du_papier  # noqa: E402

D = sys.argv[1]

coupe = partial(coupe_du_papier, D, gauche=32, droite=563, rogner=True)


for nom in sorted(os.listdir(D)):
    if not nom.endswith(".pdf"):
        continue
    v = nom[:-4]
    coupe(f"{v}-1.png", f"{v}-sommaire.png", 274, 470)
    if os.path.exists(f"{D}/{v}-2.png"):
        coupe(f"{v}-2.png", f"{v}-registre.png", 30, 780)
