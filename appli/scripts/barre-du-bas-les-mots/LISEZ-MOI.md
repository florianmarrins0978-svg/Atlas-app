# La barre du bas neuve, posée sur ce qui a été tourné avec l'ancienne

Sa demande du 7 décembre 2026 : la lettre A en gras dans la barre du bas, et
« Outils » au lieu de « Paysage », **partout**, site et visite guidée compris.
Refiger ou retourner chaque écran demanderait l'appli et une base neuve ; ce
dossier pose la barre neuve sur ce qui existe, sans toucher au reste.

| | ce qu'il fait |
|---|---|
| `poser-sur-les-figes.mjs` | réécrit les onglets d'un écran FIGÉ comme `AtlasBottomNav.tsx` les écrit désormais, et la hauteur publiée (`--atlas-barre`, 51 px). Sert la visite guidée et les planches des films du diagnostic |
| `rendre-barre.cjs` | rend la barre seule, d'avant ou neuve (la règle ci-dessus, importée), au bas d'une fenêtre de 390 × 664 |
| `poser-barre.py` | pose la barre neuve sur une image ou chaque image d'un film : l'ancienne, rendue, sert de mire pour retrouver le zoom de la caméra et le voile |
| `poser-sous-ombre.py` | la même chose sous l'ombre de la bulle de la visite, qui varie sur la barre |

## Les images de l'accueil du site (8 décembre 2026)

Tournées le 7 novembre 2026 avec des outils qui ne sont pas dans le dépôt
(`appli/scripts/tournage/LISEZ-MOI.md`). Ni serveur ni base : les écrans
d'où l'on rend la barre sont des planches figées.

```bash
D=appli/scripts/barre-du-bas-les-mots ; B=/tmp/barres ; mkdir -p $B
for v in ancienne neuve; do
  node $D/rendre-barre.cjs appli/soignee/porte-vos-clients.html $v 6 $B/chantiers-$v-6.png
  node $D/rendre-barre.cjs appli/soignee/porte-vos-clients.html $v 3 $B/chantiers-$v-3.png
  node $D/rendre-barre.cjs appli/moyen-de-reglement-termines.html $v 3 $B/termines-$v-3.png
  node $D/rendre-barre.cjs appli/soignee/planning-sans-fiche.html $v 3 $B/planning-$v-3.png
done
# un film : décodé sans arrondi biaisé, recomposé, réencodé de même
ffmpeg -i nov-film-micro.mp4 -vf "scale=in_color_matrix=bt709:in_range=tv:flags=accurate_rnd+full_chroma_int,format=rgb24" /tmp/micro/%03d.png
python3 $D/poser-barre.py /tmp/micro /tmp/micro-neuf $B/chantiers-ancienne-6.png $B/chantiers-neuve-6.png 6 2 3
python3 $D/poser-sous-ombre.py visite-apercu.jpg $B/planning-ancienne-3.png $B/planning-neuve-3.png /tmp/visite-apercu.png
```

**Ce qui a été mesuré avant de poser** : la barre d'avant, rendue ici, retombe
sur chaque image d'origine à moins d'un niveau de gris en moyenne (0,9 sur les
images fixes, 0,6 au plus sur chaque image du film du micro, zoom de 1 à
1,35 compris).
`poser-barre.py` refuse une image où l'ancienne barre ne se retrouve pas :
dans « Créer un devis », la fiche du client la couvre dès l'image 14, et ces
images ne bougent pas.

**Les pièges** :

- `ffmpeg` arrondit par défaut vers le bas en passant des couleurs du film à
  celles d'une image : un aller et retour assombrit d'un niveau. Décoder et
  réencoder avec `accurate_rnd+full_chroma_int` (et la matrice bt709 pour un
  film tourné par `_pellicule.cjs`) ;
- un ajustement de voile libre prend une feuille unie pour « la barre sous un
  voile noir » (k proche de 0) : un voile assombrit, il n'efface pas, et
  `poser-barre.py` refuse k hors de 0,5 à 1,2 ;
- une image fixe se réenregistre avec les tables JPEG de l'originale, pas une
  qualité choisie au jugé.
