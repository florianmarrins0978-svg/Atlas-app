# Un morceau d'une page de PDF mise en image par `pdftoppm`, pour une planche.
# Employée par les `decouper.py` des planches du papier (`annulations-sur-le-pdf`,
# `apport-sur-le-pdf`, `factures-d-acompte-au-dossier`, `dossier-dit-la-methode`).
from PIL import Image, ImageChops


def coupe(dossier, source, sortie, haut, bas, gauche, droite, k=200 / 72, rogner=False, quantifier=True):
    """Les bornes sont en points de la page, comptées depuis le haut ; `k`
    convertit les points en pixels de l'image. `rogner` retire le blanc sous la
    dernière ligne écrite ; `quantifier` réduit à 256 couleurs, pour une planche
    plus légère."""
    image = Image.open(f"{dossier}/{source}")
    if rogner:
        image = image.convert("RGB")
    morceau = image.crop((int(gauche * k), int(haut * k), int(droite * k), int(bas * k)))
    if rogner:
        # Sous la dernière ligne écrite, le blanc ne dit rien : il part.
        boite = ImageChops.difference(morceau, Image.new("RGB", morceau.size, (255, 255, 255))).getbbox()
        if boite:
            morceau = morceau.crop((0, 0, morceau.width, min(morceau.height, boite[3] + int(12 * k))))
    if quantifier:
        morceau.quantize(256).save(f"{dossier}/{sortie}", optimize=True)
    else:
        morceau.save(f"{dossier}/{sortie}")
