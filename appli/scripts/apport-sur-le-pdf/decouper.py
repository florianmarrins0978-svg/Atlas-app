# Les morceaux du PDF qui changent, agrandis pour la planche
# `appli/soignee/sans-banque-suite.html` : le bandeau et le sommaire de la
# page 1, la ligne A 002 de la page 3, et pour B la page du 108. Les bornes
# sont celles des pages composées par `exemple.ts` à 110 points par pouce.
# Usage (le dossier de `exemple.ts`) :
#   for v in aujourdhui a b; do pdftoppm -r 200 -png <dossier>/$v.pdf <dossier>/hd-$v; done
#   python3 appli/scripts/apport-sur-le-pdf/decouper.py <dossier>
import sys
from PIL import Image

D = sys.argv[1]
K = 200 / 110


def coupe(source, sortie, haut, bas, gauche=50, droite=860):
    Image.open(f"{D}/{source}").crop((int(gauche * K), int(haut * K), int(droite * K), int(bas * K))).save(f"{D}/{sortie}")


for v in ["aujourdhui", "a", "b"]:
    coupe(f"hd-{v}-1.png", f"{v}-bandeau.png", 345, 425)
    coupe(f"hd-{v}-3.png", f"{v}-ligne.png", 312, 445)
coupe("hd-b-1.png", "b-sommaire.png", 540, 700)
coupe("hd-b-5.png", "b-108.png", 50, 290)
