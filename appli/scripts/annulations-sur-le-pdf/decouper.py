# Les morceaux des PDF de `exemple.ts` que montre la planche
# `appli/soignee/annulations-sur-le-pdf.html` : la première page (les quatre
# chiffres et le sommaire), le registre des ventes, et la page du 5112. Les
# bornes sont en points du PDF, comptées depuis le haut de la page.
# Usage (le dossier de `exemple.ts`) :
#   for v in aujourdhui a b c; do pdftoppm -r 200 -png <dossier>/$v.pdf <dossier>/hd-$v; done
#   python3 appli/scripts/annulations-sur-le-pdf/decouper.py <dossier>
import os
import sys
from functools import partial

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from _coupe_du_papier import coupe as coupe_du_papier  # noqa: E402

D = sys.argv[1]

coupe = partial(coupe_du_papier, D, gauche=32, droite=563)


for v in ["aujourdhui", "a", "b", "c"]:
    coupe(f"hd-{v}-1.png", f"{v}-sommaire.png", 274, 526)
for v in ["aujourdhui", "c"]:
    coupe(f"hd-{v}-2.png", f"{v}-registre.png", 30, 272)
for v in ["a", "b"]:
    coupe(f"hd-{v}-6.png", f"{v}-5112.png", 30, 172)
