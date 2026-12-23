# Les morceaux des PDF de `exemple.ts` que montre la planche
# `appli/soignee/factures-d-acompte-au-dossier.html` : le sommaire de la
# première page, et le registre des ventes de la deuxième, coupé sous sa
# dernière ligne écrite. Les bornes du haut sont en points du PDF.
# Usage (le dossier de `exemple.ts`) :
#   for v in <dossier>/*.pdf; do pdftoppm -r 200 -png $v ${v%.pdf}; done
#   python3 appli/scripts/factures-d-acompte-au-dossier/decouper.py <dossier>
import os
import sys
from PIL import Image, ImageChops

D = sys.argv[1]
K = 200 / 72


def coupe(source, sortie, haut, bas, gauche=32, droite=563):
    image = Image.open(f"{D}/{source}").convert("RGB")
    morceau = image.crop((int(gauche * K), int(haut * K), int(droite * K), int(bas * K)))
    # Sous la dernière ligne écrite, le blanc ne dit rien : il part.
    boite = ImageChops.difference(morceau, Image.new("RGB", morceau.size, (255, 255, 255))).getbbox()
    if boite:
        morceau = morceau.crop((0, 0, morceau.width, min(morceau.height, boite[3] + int(12 * K))))
    morceau.quantize(256).save(f"{D}/{sortie}", optimize=True)


for nom in sorted(os.listdir(D)):
    if not nom.endswith(".pdf"):
        continue
    v = nom[:-4]
    coupe(f"{v}-1.png", f"{v}-sommaire.png", 274, 470)
    if os.path.exists(f"{D}/{v}-2.png"):
        coupe(f"{v}-2.png", f"{v}-registre.png", 30, 780)
