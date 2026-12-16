# Le corpus : chaque document, ce qu'il porte VRAIMENT (posé à la main en le
# regardant), et la zone large où vit son logo (vérité = encre serrée dedans).
CORPUS = [
  # id, fichier, ce qu'on attend du logo, zone (fractions de l'image) ou None, niveau
  ("indy-sobre",       "Devis-D202401-2-1-min.png", "aucun", None, 1),
  ("sumup",            "modele-devis-sans-TVA-sumup.png", "aucun", None, 1),
  ("kafeo",            "exemple-devis-kafeo.png", "aucun", None, 1),
  ("kicklox",          "exemple-devis-kicklox.png", "aucun", None, 1),
  ("canva-titre",      "exemple-devis-canva.png", "aucun", None, 2),
  ("clic-cadre",       "devis-clic-facture.png", "emplacement", None, 2),
  ("micro-logo-texte", "exemple-devis-micro-entreprise.png", "emplacement", None, 2),
  ("travaux-cadre",    "modele-devis-travaux.png", "emplacement", None, 2),
  ("zervant-rond",     "modele-devis-zervant.png", "emplacement", None, 2),
  ("office-cadre",     "modele-microsoft-office.png", "emplacement", None, 2),
  ("obat-pdf-cadre",   "obat-pdf-auto-entrepreneur.png", "emplacement", None, 2),
  ("batirenov",        "exemple-devis-auto-entrepreneur.png", "logo", (0.05, 0.0, 0.33, 0.19), 3),
  ("dupont",           "modele-devis-batiment.png", "logo", (0.03, 0.02, 0.18, 0.11), 3),
  ("renovia",          "exemple-devis-travaux-salle-de-bain.png", "logo", (0.04, 0.015, 0.24, 0.105), 3),
  ("indy-rose",        "Devis-D202402-2-1-min.png", "logo", (0.04, 0.03, 0.26, 0.19), 4),
  ("tolteck-excel",    "modele-devis-batiment-e1692296994270.png", "logiciel", None, 4),
  ("atelier-demo",     "fictive-atelier-demo.png", "logo", (0.33, 0.209, 0.67, 0.33), 4),
  ("confrere",         "confrere.png", "logo", (0.25, 0.21, 0.68, 0.335), 4),
  ("pas-un-devis",     "devis-batiment.png", "pas-document", None, 4),
]
# D'où vient chaque document : des modèles publics, téléchargés le 16 décembre
# 2026. Ils ne sont PAS dans le dépôt (images de tiers, dépôt public) : le banc
# les relit dans $BANC/corpus/, en PNG (un PDF est rendu en page 1).
OBAT = "https://www.obat.fr/blog/wp-content/"
SOURCES = {
  "indy-sobre":       "https://www.indy.fr/wp-content/uploads/Devis-D202401-2-1-min.png",
  "indy-rose":        "https://www.indy.fr/wp-content/uploads/Devis-D202402-2-1-min.png",
  "sumup":            OBAT + "uploads/2026/02/modele-devis-sans-TVA-sumup.jpg",
  "kafeo":            OBAT + "uploads/smush-webp/2026/11/exemple-devis-kafeo.jpg.webp",
  "kicklox":          OBAT + "uploads/2022/04/exemple-devis-kicklox.jpg",
  "canva-titre":      OBAT + "uploads/smush-webp/2026/11/exemple-devis-canva.jpg.webp",
  "clic-cadre":       OBAT + "uploads/smush-webp/2026/11/devis-clic-facture.jpg.webp",
  "micro-logo-texte": OBAT + "uploads/2022/04/exemple-devis-micro-entreprise.jpg",
  "travaux-cadre":    OBAT + "uploads/smush-webp/2026/11/modele-devis-travaux.jpg.webp",
  "zervant-rond":     OBAT + "uploads/smush-webp/2026/11/modele-devis-zervant.jpg.webp",
  "office-cadre":     OBAT + "uploads/smush-webp/2026/11/modele-microsoft-office.jpg.webp",
  "obat-pdf-cadre":   "https://www.obat.fr/blog/wp-content/uploads/2022/04/Modele-devis-auto-entrepreneur.pdf",
  "batirenov":        OBAT + "uploads/2021/01/exemple-devis-auto-entrepreneur.png",
  "dupont":           OBAT + "uploads/2022/02/modele-devis-batiment.jpg",
  "renovia":          OBAT + "uploads/2022/04/exemple-devis-travaux-salle-de-bain.webp",
  "tolteck-excel":    "https://www.tolteck.com/wp-content/uploads/2017/02/modele_devis_batiment-e1692296994270.jpg",
  "pas-un-devis":     OBAT + "uploads/smush-webp/2026/08/devis-batiment.jpg.webp",
  # rendue depuis ../facture-photo.html, fictive
  "atelier-demo":     None,
  # la photo que le patron a envoyée le 16 décembre : jamais copiée hors de sa machine
  "confrere":         None,
}

# Les photos de papier fabriquées : (id source, graine)
PHOTOS = [("batirenov", 1), ("dupont", 2), ("renovia", 3), ("atelier-demo", 4), ("confrere", 5), ("sumup", 6), ("office-cadre", 7)]
