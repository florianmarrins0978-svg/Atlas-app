# Le logo à sa place, lots 2 et 3 : le fond de page et le texte

**9 décembre 2026.** Le reste de ta planche du 8 décembre (`logo-a-sa-place.html`), sur ton rappel : *« je t'avais demandé de me coder entièrement la page »*. Le lot 1 (le logo d'en-tête, plusieurs logos) est sur `main` depuis ce matin. Codé sans batterie, comme tu l'as demandé.

| Lot | Ce qu'il porte | État |
|---|---|---|
| 1, le logo d'en-tête | glisser, coin, deux doigts, « Visibilité », « En tête de page », « Remettre », plusieurs logos | sur `main` |
| **2, le fond de page** | « En fond de page », ton logo ou une image à toi, place, angle, visibilité, sur chaque page | **codé**, batterie sur ton « oui » |
| **3, le texte** | vingt polices, taille, couleur, gras, italique, souligné, surligné, alignement, « Arquer » au doigt | **codé**, même batterie |

## Le fond de page, point par point

| Dans la planche | Dans l'appli | Où |
|---|---|---|
| « En fond de page » sous ton logo | fait, sur « Placer mon logo » **et** dans « Mon logo » de L'allure | `PlacerClient.tsx`, `AllureClient.tsx` |
| par défaut, ton logo | fait | `fondDuJour` |
| « Changer » : une image à toi pour le fond | fait, une photo ou un PDF, rangée à part de ton logo | `changerFondAction`, migration 0224 |
| « Mon logo » pour y revenir | fait, l'image du fond est alors effacée | `fondSurMonLogoAction` |
| glisser, grandir jusqu'à trois fois la page, déborder | fait, 60 points en restent toujours sur la page | `places-du-papier.ts` |
| tourner à deux doigts | fait, aimanté à l'endroit et au quart de tour | `PlacerClient.tsx` |
| « Visibilité », de 3 % à 60 % | fait, l'opacité est dans le PDF | `document-commun.ts` |
| derrière tout, sur chaque page | fait, il ne pousse rien | `document-commun.ts` |
| l'aperçu de L'allure le montre | fait | `pieces.tsx` |

## Le texte, point par point

| Dans la planche | Dans l'appli | Où |
|---|---|---|
| « Un texte » et son champ | fait, il part **vide** | `PlacerClient.tsx`, `OutilsDuTexte.tsx` |
| les vingt polices de « Mise en forme », avec « comme Arial » | fait, chacune écrite dans sa police | `OutilsDuTexte.tsx` |
| la taille, de 6 à 60 points | fait, au menu et au pincement | `OutilsDuTexte.tsx` |
| tes couleurs et « Autre couleur » | fait | `OutilsDuTexte.tsx` |
| gras, italique, souligné, surligné | fait, le champ les montre aussi | `OutilsDuTexte.tsx` |
| gauche, centre, droite | fait | `OutilsDuTexte.tsx` |
| glisser, grandir, tourner | fait | `PlacerClient.tsx` |
| le texte pousse l'en-tête comme le logo | fait, **la même règle à l'écran et dans le PDF** | `src/lib/texte-de-la-page.ts` |
| « Arquer » à côté de « Un texte », en or une fois enfoncé | fait | `PlacerClient.tsx` |
| enfoncé : la page remonte, le doigt qui monte bombe, qui descend creuse | fait, à un ou deux doigts, aimanté au droit, le pourcentage affiché | `PlacerClient.tsx` |
| souligné et surligné suivent l'arc | fait, à l'écran et dans le PDF | `texte-de-la-page.ts` |
| l'aperçu de L'allure le montre | fait | `pieces.tsx` |

**Une facture partie garde le fond et le texte du jour de son envoi**, comme le logo.

**Sans rien allumé, ton devis reste celui d'avant, au point près.** Une suite le vérifie.

## Ce qui a été fait autrement que la planche

| | Pourquoi |
|---|---|
| **le texte part vide** ; la planche montrait deux lignes d'exemple | un mot inventé partirait sur tes devis |
| **l'italique est penché**, pas dessiné | aucune des vingt polices n'a son italique ; le PDF penche comme ton téléphone, de 14° |
| **« Placer sur la page » reste là sans logo** | le texte et le fond s'y posent sans lui |
| **« Remettre le logo comme aujourd'hui » éteint le texte et le fond**, sans effacer tes mots | tu les retrouves en les rallumant |
| **une police qui manque ne bloque pas le devis** | le texte s'écrit dans celle du document, et le journal le dit |

## Ce que j'avais écrit et qui est faux maintenant

- Le document du lot 1 disait : « Placer sur la page », *le bouton n'apparaît qu'avec un logo*. Il est maintenant toujours là.

## Trouvé en route

Le contrôle de style refusait trois gestes de l'écran (une façon d'écrire que React interdit, qui peut laisser l'écran en retard sur ce que tu as touché). Réécrits proprement, rien de contourné.

## Les chiffres

| Contrôle | Résultat |
|---|---|
| types | vert |
| style | 0 erreur |
| la règle des places (`test-places-du-papier`) | 69 cas verts |
| la composition du texte (`test-texte-de-la-page`) | 14 cas verts |
| le PDF (`test-logo-a-sa-place-pdf`) | 31 cas verts, dont l'arc, l'angle et l'opacité relus **dans** le PDF |
| code mort, tirets, flèches, couches, pansements, nom Cause, chartes, fichiers rangés | verts |
| suite base, suite navigateur (texte, gras, Arvo, arc, fond, ton image, « Mon logo », L'allure) | **écrites, pas jouées** |
| les écrans | **pas regardés** : il faut le port 3000, donc ton « oui » |

## Ce qui reste ouvert

| | Qui |
|---|---|
| **la batterie** : le lot touche la base et le devis (niveau 3) | toi, ton « oui » |
| **la page noire** que tu as vue en agrandissant le logo est réparée par une autre session (`sleepy-thompson`), pas encore sur `main`. Sans elle, le fond est caché sous la page noire sur « Placer mon logo » (le PDF et L'allure ne sont pas touchés). Les deux lots devraient partir ensemble | toi : une seule batterie pour les deux ? |
| des mentions en bas de page aussi, ou seulement en haut comme la planche | toi |
| l'écran où tu rédiges ton devis ne montre que ton premier logo, ni le texte ni le fond | une planche d'abord, si tu le veux |
