# Les morceaux du PDF qui changent, agrandis pour la planche
# `appli/soignee/sans-banque-suite.html` : le bandeau et le sommaire de la
# page 1, la ligne A 002 de la page 3, et pour B la page du 108. Les bornes
# sont celles des pages composées par `exemple.ts` à 110 points par pouce.
# Usage (le dossier de `exemple.ts`) :
#   for v in aujourdhui a b; do pdftoppm -r 200 -png <dossier>/$v.pdf <dossier>/hd-$v; done
#   python3 appli/scripts/apport-sur-le-pdf/decouper.py <dossier>
import os
import sys
from functools import partial

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from _coupe_du_papier import coupe as coupe_du_papier  # noqa: E402

D = sys.argv[1]

coupe = partial(coupe_du_papier, D, gauche=50, droite=860, k=200 / 110, quantifier=False)


for v in ["aujourdhui", "a", "b"]:
    coupe(f"hd-{v}-1.png", f"{v}-bandeau.png", 345, 425)
    coupe(f"hd-{v}-3.png", f"{v}-ligne.png", 312, 445)
coupe("hd-b-1.png", "b-sommaire.png", 540, 700)
coupe("hd-b-5.png", "b-108.png", 50, 290)
