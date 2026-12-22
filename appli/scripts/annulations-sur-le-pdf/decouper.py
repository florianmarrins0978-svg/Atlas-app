# Les morceaux des PDF de `exemple.ts` que montre la planche
# `appli/soignee/annulations-sur-le-pdf.html` : la première page (les quatre
# chiffres et le sommaire), le registre des ventes, et la page du 5112. Les
# bornes sont en points du PDF, comptées depuis le haut de la page.
# Usage (le dossier de `exemple.ts`) :
#   for v in aujourdhui a b c; do pdftoppm -r 200 -png <dossier>/$v.pdf <dossier>/hd-$v; done
#   python3 appli/scripts/annulations-sur-le-pdf/decouper.py <dossier>
import sys
from PIL import Image

D = sys.argv[1]
K = 200 / 72


def coupe(source, sortie, haut, bas, gauche=32, droite=563):
    Image.open(f"{D}/{source}").crop((int(gauche * K), int(haut * K), int(droite * K), int(bas * K))).quantize(256).save(f"{D}/{sortie}", optimize=True)


for v in ["aujourdhui", "a", "b", "c"]:
    coupe(f"hd-{v}-1.png", f"{v}-sommaire.png", 274, 526)
for v in ["aujourdhui", "c"]:
    coupe(f"hd-{v}-2.png", f"{v}-registre.png", 30, 272)
for v in ["a", "b"]:
    coupe(f"hd-{v}-6.png", f"{v}-5112.png", 30, 172)
