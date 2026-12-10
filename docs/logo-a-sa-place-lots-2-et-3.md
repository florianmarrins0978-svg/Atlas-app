# Le logo à sa place, lots 2 et 3 : le fond de page et le texte

**9 décembre 2026.** Le reste de ta planche du 8 décembre (`logo-a-sa-place.html`), sur ton rappel : *« je t'avais demandé de me coder entièrement la page »*. Le lot 1 (le logo d'en-tête, plusieurs logos) est sur `main` depuis ce matin. Codé sans batterie, comme tu l'as demandé.

| Lot | Ce qu'il porte | État |
|---|---|---|
| 1, le logo d'en-tête | glisser, coin, deux doigts, « Visibilité », « En tête de page », « Remettre », plusieurs logos | sur `main` |
| **2, le fond de page** | « En fond de page », ton logo ou une image à toi, place, angle, visibilité, sur chaque page | **sur `main`** le 10 décembre |
| **3, le texte** | vingt polices, taille, couleur, gras, italique, souligné, surligné, alignement, « Arquer » au doigt | **sur `main`** le 10 décembre |

## Le fond de page, point par point

| Dans la planche | Dans l'appli | Où |
|---|---|---|
| « En fond de page » sous ton logo | fait, sur « Placer mon logo » **et** dans « Mon logo » de L'allure | `PlacerClient.tsx`, `AllureClient.tsx` |
| par défaut, ton logo | fait | `fondDuJour` |
| « Changer » : une image à toi pour le fond | fait, une photo ou un PDF, rangée à part de ton logo | `changerFondAction`, migration 0227 |
| « Mon logo » pour y revenir | fait, l'image du fond est alors effacée | `fondSurMonLogoAction` |
| glisser, grandir jusqu'à trois fois la page, déborder | fait, 60 points (ou sa moitié, s'il est petit) en restent toujours sur la page | `places-du-papier.ts` |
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

## Ton logo coupé par le papier (ta demande de ce soir)

*« si je veux couper mon logo en deux parce que je veux le mettre trop en haut, je dois pouvoir »*

| | Avant | Maintenant |
|---|---|---|
| tirer au-delà du haut, de la gauche, de la droite | il s'arrêtait au bord du papier | **il sort**, le papier le coupe, à l'écran comme sur le PDF |
| ce qui reste sur la page | tout | 60 points au moins, ou sa moitié s'il est petit : ton doigt le reprend toujours |
| le zoom | la largeur de la page | **trois pages**, comme le fond |
| ce qu'il garde | le haut de la page | pareil : il reste dans l'en-tête, il ne descend pas sur le tableau |
| le nom et les références | sous le logo | sous ce qui en reste |
| le logo des services à la personne | à côté du tien | pareil, mais toujours entier sur le papier (la loi l'exige sur la pièce) |

**Une seule règle pour ton logo et pour le fond**, au lieu de deux qui se ressemblaient : c'est la même borne qui sert à l'écran, au PDF et à la relecture en base.

**Trouvé en le faisant** : un fond debout (une image plus haute que large), grandi au plus et monté tout en haut, aurait **disparu au rechargement**. Corrigé avec : c'est maintenant son plus grand côté qui fait trois pages, et une suite vérifie que toute place que tu peux donner se relit.

## Ton vrai devis, jamais un exemple (ta demande de ce soir)

| Ce que tu as | Ce que « Placer mon logo » montre |
|---|---|
| au moins un devis envoyé | **ton dernier devis envoyé**, celui que ton client a reçu |
| seulement des brouillons | **ton dernier brouillon**, avec ton vrai client et tes lignes |
| aucun devis | « Faites d'abord un devis : le logo se place sur le vôtre. » |

Le devis d'exemple (client inventé, lignes factices) n'y apparaît plus jamais. Un brouillon plus récent ne passe pas devant ton dernier envoyé. « Voir un exemple » dans Devis et factures garde sa facture d'exemple : ce n'est pas l'écran où tu places ton logo. **Écrit, pas joué** : le contrôle vide la base, il part avec la batterie.

## Ton espace et ses 332 versions de retard

Trouvé et corrigé à part, pour qu'il parte sur `main` sans attendre le logo : `docs/espace-en-retard.md`. En une phrase : à l'allumage, deux programmes allaient chercher le code à la même seconde, et la mise à jour perdait.

## Ce soir : l'autre session réunie à celle-ci

Sur ton ordre, sa branche (ton dernier devis envoyé sur « Placer mon logo », la page qui ne s'affiche plus noire) est fusionnée dans la mienne. **Une seule batterie pour tout.** Aucun conflit dans le code, seulement dans les fichiers de suivi.

**Un défaut trouvé en fusionnant, et corrigé** : sur ton vrai devis, le logo des services à la personne était dessiné dans la page de fond, à la place de ton logo, caché dessous, et il faisait descendre ton nom une deuxième fois. Sur le PDF, lui, il est à droite de tes logos. Maintenant l'écran le pose comme le PDF, à côté des tiens, et il les suit quand tu les déplaces. **Lu dans le code, pas vu à l'écran**. Un contrôle le tient, écrit, joué avec la batterie.

## Ce qui a été fait autrement que la planche

| | Pourquoi |
|---|---|
| **le texte part vide** ; la planche montrait deux lignes d'exemple | un mot inventé partirait sur tes devis |
| **l'italique est penché**, pas dessiné | aucune des vingt polices n'a son italique ; le PDF penche comme ton téléphone, de 14° |
| **« Placer sur la page » reste là sans logo** | le texte et le fond s'y posent sans lui |
| **« Remettre le logo comme aujourd'hui » éteint le texte et le fond**, sans effacer tes mots | tu les retrouves en les rallumant |
| **une police qui manque ne bloque pas le devis** | le texte s'écrit dans celle du document, et le journal le dit |

## Trouvé par la batterie, et corrigé

**« Placer mon logo » enregistrait en boucle.** Chaque enregistrement fait relire la page (pour que L'allure montre ton logo à jour au retour). L'écran reprenait alors ses logos à leur place de départ, ce qui enregistrait de nouveau : six fois en 2,5 secondes sans que tu touches rien, tant que l'écran restait ouvert après ton premier geste. Et ce que tu avais choisi (le texte, « Arquer ») revenait au premier logo. **Ce défaut était déjà sur `main` depuis le lot 1.** Maintenant l'écran ne reprend rien quand la page se relit. Vu rouge (six envois), vert après.

**Le contrôle d'« Arquer » mesurait mal** : il voulait que le coin du texte ne bouge pas. Arqué, le texte change de hauteur, donc son coin bouge ; son milieu, lui, reste en place, comme la planche le veut. Il mesure maintenant le milieu.

**Une suite d'un autre coin, corrigée à part et déjà sur `main`** : celle du veilleur de ton espace prenait parfois un port déjà occupé et tombait au hasard.

## Ce que j'avais écrit et qui est faux maintenant

- Le document du lot 1 disait : « Placer sur la page », *le bouton n'apparaît qu'avec un logo*. Il est maintenant toujours là.
- Le lot 1 disait que le logo d'en-tête reste dans la page. Depuis ce soir, il en sort, sur ta demande.

## Trouvé en route

Le contrôle de style refusait trois gestes de l'écran (une façon d'écrire que React interdit, qui peut laisser l'écran en retard sur ce que tu as touché). Réécrits proprement, rien de contourné.

## Les chiffres

| Contrôle | Résultat |
|---|---|
| types | vert |
| style | 0 erreur |
| la règle des places (`test-places-du-papier`) | 77 cas verts, dont sept rouges sur l'ancienne règle du logo |
| la composition du texte (`test-texte-de-la-page`) | 14 cas verts |
| le PDF (`test-logo-a-sa-place-pdf`) | 33 cas verts, dont l'arc, l'angle et l'opacité relus **dans** le PDF, et le logo coupé par le papier |
| code mort, tirets, flèches, couches, pansements, nom Cause, chartes, fichiers rangés | verts |
| suites base | **694 sur 694** |
| suites navigateur (dont texte, gras, Arvo, arc, fond, ton image, « Mon logo », L'allure, le logo tiré au-delà du coin) | **237 sur 239** ; les deux rouges ne viennent pas du logo : la dictée vidée est rouge aussi sur `main` (une autre session), la main-d'œuvre repasse au vert des deux côtés |
| connexion derrière un proxy | verte |
| les écrans | parcourus par les suites navigateur ; pas regardés à la main |

## Ce qui reste ouvert

**Rien de la planche n'est oublié** : chaque bouton de `logo-a-sa-place.html` a son code, et le tout est sur `main`. Ce qui reste, ce sont tes décisions.

| | Qui |
|---|---|
| **essayer « Placer mon logo » sur ton espace** (le logo coupé, le fond, le texte, ton dernier devis ou ton brouillon, le logo des services), une fois ton espace rallumé | toi |
| **la planche de l'autre session**, ton dernier devis sur « Placer mon logo » : `soignee/logo-sur-le-vrai-devis.html` | toi, ton avis |
| **l'en-tête de ce dernier devis** : il garde ton nom et tes mentions du jour où il est parti ; si tu les as changés depuis, le haut de la page diffère un peu de ton prochain devis. Garder, ou mettre ceux d'aujourd'hui ? | toi |
| **ton espace** : il servait le code du 4 décembre. Rallume-le ; si la fiche dit encore du retard, touche « Chercher les dernières corrections » dans Réglages (`docs/espace-en-retard.md`) | toi |
| des mentions en bas de page aussi, ou seulement en haut comme la planche | toi |
| l'écran où tu rédiges ton devis ne montre que ton premier logo, ni le texte ni le fond | une planche d'abord, si tu le veux |
| l'aperçu de L'allure montre ton logo en petit : il ne montre pas la coupe (« Placer mon logo » et le PDF, si) | rien à faire, sauf si tu veux la voir là aussi |
