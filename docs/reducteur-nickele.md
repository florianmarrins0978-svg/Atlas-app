# Le réducteur nickelé dans la nourrice en 3D : le retour

*30 novembre 2026. Ta demande du 29, avec quatre photos : « isole l'objet, et utilise-le pour l'ajouter à la nourrice d'arrosage à la place du réducteur de pression noir, c'est celui-là qu'on utilise par défaut. Mets-le en réaliste. » Puis, le 30 : « tu peux le nommer réducteur de pression PN15 en 3/4 de pouce ».*

**La planche :** `appli/arrosage-nourrice-3d-reducteur.html`
<https://florianmarrins0978-svg.github.io/Atlas-app/arrosage-nourrice-3d-reducteur.html>

Rien dans l'appli : le plan, le PDF et le site montrent encore le noir. Niveau 1, aucune batterie.

## Le verdict, point par point

| Ce que tu demandais | Verdict | Où le lire |
|---|---|---|
| Isoler l'objet | **fait** : tes quatre photos détourées, sans rien de la table ni du jardin | `appli/arrosage-photos/regulateur-ff34-*.png` |
| Le poser dans la nourrice à la place du noir | **fait sur la planche**, de 1 à 6 voies ; **pas dans l'appli** | `appli/regulateur-3d/` |
| Celui qu'on utilise par défaut | **noté** : le noir était la photo d'un site marchand, posée le 18 octobre en attendant les tiennes. Il disparaît de l'appli avec le lot qui attend ton oui | `TODO.md` |
| En réaliste | **fait** : nickel grenu de fonderie, laiton nu des bouches et du bouchon, capuchon cannelé, vrais filets, flèche et marquages moulés | `appli/regulateur-3d/piece.js`, `matieres.js` |
| Son nom | **fait sur la planche** : « Réducteur de pression PN15 3/4" ». Au catalogue avec le lot de l'appli | la planche |

## Ce qui est mesuré, ce qui est estimé

| | Mesuré sur tes photos | Estimé |
|---|---|---|
| le corps | huit pans, 62 mm de long (61,3 et 63,2 sur les deux profils) | **32 mm sur plats : toute l'échelle en dépend**, aucune photo ne porte de règle |
| la cloche | collerette de 32,6 mm, six pans de 21, col de 19 | rien |
| le capuchon | 19,6 mm, 10 mm de haut | 56 cannelures (une trentaine comptée sur la moitié visible) |
| le bas | anneau de 37,7 mm, six pans de 21,6, fût de 22,2, bouchon moleté de 22,5 | le dessous du bouchon, sur aucune photo |
| les bouches | le laiton nu, le fond conique, la demi-lune, la tige | leur profondeur ; laquelle est l'entrée |

## Ce qui a été fait autrement, et pourquoi

1. **La planche d'abord, l'appli ensuite.** Poser la pièce dans le jeu de la nourrice change l'écran du plan et périme les 27 photos du PDF : c'est un niveau 3, donc une batterie, donc ton oui.
2. **La cloche vers le haut du regard.** Couchée, la pièce déborde de 47 mm d'un côté et de 59 de l'autre, pour 100 mm entre deux voies : deux réducteurs voisins se toucheraient.
3. **Le poinçon du fabricant n'est pas dessiné.** Aucun logo dans cette scène depuis le 22 novembre. La flèche, « MADE IN ITALY », « 3/4 » et « PN15 » le sont.
4. **« Noir » sur la planche** remet l'ancien, pour comparer.
5. **Le nom sans « FF ».** Tu as dit « réducteur de pression PN15 en 3/4 de pouce » : c'est ce qui est écrit.

## Ce que j'ai fait de faux en route

- **Le fût du corps coupait les deux bouches** : on voyait une bande de nickel dans le laiton. Vu au rendu, corrigé.
- **La flèche sortait hachée**, en tirets. Les marquages sont maintenant des joncs d'un seul tenant.
- **Le chanfrein des bouts était trois fois trop large** par rapport à ta photo de profil.
- **Le détourage automatique prenait l'ombre pour la pièce** : au pied de la pièce l'ombre perd le bleu de la table. Le bord côté ombre est tracé à la main sur trois photos, la quatrième (devant le jardin) entièrement.
- **Mon contrôle est resté bloqué une demi-heure**, sans rien dire. La cause n'était pas la planche (voir plus bas).

## Un défaut trouvé en chemin, pas corrigé

**La scène 3D redessine sans fin sur certains cadrages**, l'image immobile. Reproduit et mesuré : les commandes de caméra de three font osciller leur cible d'un dernier chiffre, et la scène croit qu'on tourne. Ce n'est ni la planche ni ta pièce : ça tombe au hasard, dans l'écran du plan aussi. Ce que ça coûte : un téléphone qui chauffe tant que l'écran reste ouvert, et une image floue sur un appareil lent. La scène est servie par l'appli : la correction part avec le lot de l'appli. `TODO.md` porte la mesure.

## Les contrôles

Dans Chromium sans écran, à 390 points, au doigt : **45 contrôles, tous verts.**

| | |
|---|---|
| les 21 nourrices (1 à 6 voies, 1 à toutes en goutte-à-goutte), avec le nickelé puis le noir | vissages justes, pire écart à l'axe 0,00001 mm |
| chaque bouton, le toucher qui éclate et remonte, le glissé, Entrée au clavier | verts |
| la pièce seule, son nom, « Noir » | verts |
| 390 points, 360 points, téléphone couché ; sans WebGL ; mouvements réduits | verts |
| la planche de la nourrice du 22 novembre | montre toujours le noir, à l'identique (369 044 triangles) |
| ta pièce | 18 538 triangles (le noir : 15 000) ; la 6 voies toutes en goutte-à-goutte : 570 582 |

Pas éprouvé : un iPhone (rendu logiciel ici).

## Ce qui reste ouvert, et qui tranche

| | Qui |
|---|---|
| La pièce te va-t-elle ? | toi |
| Ton oui à la batterie, pour la porter dans l'appli (la pièce, son nom au catalogue, ta photo dans la liste des pièces, les photos du PDF) | toi |
| Les 32 mm sur plats du corps, au pied à coulisse | toi |
