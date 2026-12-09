# Le logo à sa place, lot 1 : le logo d'en-tête

**9 décembre 2026.** Ta planche du 8 décembre (`logo-a-sa-place.html`), sur ton « coder cette planche-là » et ton « N'oubliez rien ». Plusieurs logos ajoutés le même jour, sur ton « tu peux coder ça, ne lance pas de batterie ».

La planche se code en trois lots. Chacun touche la base et le devis, donc chacun a sa batterie :

| Lot | Ce qu'il porte | État |
|---|---|---|
| **1, le logo d'en-tête** | glisser, tirer le coin, tourner à deux doigts, « Visibilité », « En tête de page », « Remettre le logo comme aujourd'hui », l'aperçu, **plusieurs logos** | **codé**, batterie à jouer sur ton « oui » |
| 2, le fond de page | « En fond de page », sa propre image (« Changer », « Mon logo »), place, angle, visibilité | à coder ensuite |
| 3, le texte encadré | vingt polices, taille, couleur, gras, italique, souligné, surligné, alignement, « Arquer » au doigt | à coder après le 2 |

Le logo en PDF pris dans Fichiers est déjà codé, sur la branche du lot d'avant. Il attend la même batterie.

## Ce que le lot 1 fait, point par point

| Dans la planche | Dans l'appli | Où |
|---|---|---|
| « Placer sur la page » sous « Mon logo » | fait, le bouton n'apparaît qu'avec un logo | `AllureClient.tsx` |
| l'écran « Placer mon logo » sur la vraie page | fait : la page est ton devis d'exemple, composé par la fabrique du PDF elle-même | `placer/PlacerClient.tsx`, `/api/reglages/papier-a-placer` |
| glisser, aimanté au centre et aux marges | fait | `PlacerClient.tsx`, `aimanterTete` |
| tirer le coin pour l'agrandir | fait, jusqu'aux bords et à toute la largeur | `grandirTete`, `bornerTete` |
| deux doigts : grandir et tourner, l'angle affiché | fait, aimanté à l'endroit et au quart de tour | `PlacerClient.tsx` |
| ce que le logo touche passe dessous, le trait suit | fait, **la même règle à l'écran et dans le PDF** | `src/lib/places-du-papier.ts` |
| « En tête de page » | fait : décoché, le logo quitte le PDF **et** l'écran où tu rédiges le devis | `devis-complet/page.tsx` |
| « Visibilité », de très pâle au logo plein | fait, l'opacité est dans le PDF | `document-commun.ts` |
| « Remettre le logo comme aujourd'hui » | fait | `PlacerClient.tsx` |
| l'aperçu de « L'allure » montre le logo à sa place | fait, tourné et pâli | `pieces.tsx` |
| enregistré au fur et à mesure | fait, à la fin de chaque geste | `placerLogoAction` |
| au clavier (sur l'ordinateur) | ajouté : flèches, plus et moins, crochets pour tourner | `PlacerClient.tsx` |

**Sans rien placé, ton devis reste celui d'avant, au point près.** Une suite le vérifie.

**Une facture partie garde la place du jour de son envoi.** Si tu bouges ton logo ensuite, elle ne change pas. Les factures plus anciennes gardent la place d'avant.

**Le logo des services à la personne suit le tien** : à sa droite, à sa gauche s'il n'y a pas la place, dessous sinon.

## Plusieurs logos, point par point

| Dans la planche | Dans l'appli | Où |
|---|---|---|
| « Ajouter un logo », quatre au plus, puis « Quatre logos au plus. » | fait | `AllureClient.tsx`, `ajouterLogoAction` |
| une ligne par logo, avec « Changer » et « Retirer » | fait | `AllureClient.tsx` |
| un logo ajouté se pose à droite du dernier, à sa taille du jour | fait, contre la marge s'il ne tient plus | `placeDUnNouveau` |
| « Changer » garde la place et la hauteur | fait, la largeur suit la nouvelle image | `apresLeChangementDe` |
| « Retirer » le premier : le suivant devient le premier, là où il était | fait | `retirerUnLogo` |
| le rail pour choisir lequel le doigt déplace, dès qu'il y en a deux sur la page | fait, chacun par sa vignette | `PlacerClient.tsx` |
| un appui sur un logo le choisit, un doigt qui glisse déplace le choisi | fait | `PlacerClient.tsx` |
| un interrupteur et une « Visibilité » par logo | fait | `PlacerClient.tsx` |
| « Remettre le logo comme aujourd'hui » éteint les autres sans les retirer | fait | `PlacerClient.tsx` |
| l'aperçu de « L'allure » les montre tous | fait | `pieces.tsx` |
| le PDF les pose tous, l'en-tête s'écarte de chacun | fait, devis, facture, avoir et contrat | `document-commun.ts` |

**Une facture partie garde les logos du jour de son envoi.** Un logo ajouté après n'y entre pas, un logo éteint n'y revient pas.

**Ton export et la fermeture du compte emportent aussi tes logos en plus.** Un client ne peut lire que les logos de son artisan, comme pour le tien.

## Ce qui a été fait autrement que la planche

**Un logo en hauteur ne peut plus envoyer ton nom hors de la feuille.** La planche ne limitait que la largeur du logo, et son logo d'essai était en largeur. Avec un logo debout grandi au maximum, ton nom partait sous la feuille (il mesurait plus de trois pages de haut). Le bas du logo s'arrête maintenant au milieu de la page. Un logo en largeur, comme celui de la planche, n'y perd rien.

**Une image que le PDF ne sait pas lire est refusée dès l'envoi** (« Cette image ne s'ouvre pas. Essayez un PNG ou un JPEG. »). Sinon elle partait absente du devis, sans que tu le saches.

**Un écran « Placer mon logo » resté ouvert ne réécrit pas un logo retiré ailleurs.** Sa place serait restée en base, et elle aurait pu prendre celle d'un vrai logo.

## Ce qui n'a PAS encore été éprouvé

| | |
|---|---|
| la batterie | **pas jouée** : elle attend ton « oui » |
| les écrans | **pas regardés ICI** : il faut lancer le serveur, donc ton « oui » aussi. La batterie prend les captures |
| la suite navigateur | écrite, jamais jouée : `test-placer-mon-logo-e2e.ts` |
| les suites base | écrites, jamais jouées : `test-places-du-papier-db.ts` (dont ajouter, quatre au plus, retirer, isolation), `test-fichiers-autorisation-db.ts` (un logo en plus ne se lit pas chez un autre) |
| deux doigts | pas jouable en suite : le geste se joue à la souris et au clavier, le pincement reste à essayer sur ton téléphone |

## Les contrôles joués ici, sans base ni serveur

| Contrôle | Résultat |
|---|---|
| types, lint | verts (avertissements sur des images, comme ailleurs dans l'appli) |
| la règle (`test-places-du-papier.ts`) | 52 cas verts, dont 18 pour plusieurs logos |
| le papier (`test-logo-a-sa-place-pdf.ts`) | 20 cas verts, dont 6 pour plusieurs logos |
| l'allure du PDF, d'avant | verte |
| tirets, flèches, pansements, couches, code mort, chartes, nom Cause, fichiers stockés, mode d'emploi, chiffres | verts |

## Ce qui reste ouvert

| Point | Qui tranche |
|---|---|
| jouer la batterie du lot 1 | toi, par ton « oui » |
| l'écran où tu rédiges ton devis ne montre que ton premier logo, les autres sont sur le PDF | toi : les y montrer tous ? une planche d'abord |
| coder le lot 2, le fond de page | moi, après la batterie du 1 |
| coder le lot 3, le texte encadré | moi, après le 2 |
