# Une photo debout sur le papier (16 décembre 2026)

**Sa réponse :** *« Ensuite code »*, aux points restés ouverts du lot du fond
(`docs/lot-fond-sur-quelles-pages.md`).

`ARCHITECTURE.md` §737. Aucune migration. Aucun fichier rangé n'est réécrit.
**Sa décision du 16 décembre** : une seule batterie pour ce lot et celui du
niveau (`docs/lot-niveau-des-fichiers-d-appli.md`).

---

## Ce qui est livré

| Point ouvert | Verdict | Où |
|---|---|---|
| Les logos déjà rangés couchés (27 octobre au 16 décembre) | **fait** : ils sortent debout dès que le code est servi, sans script et sans rien réécrire chez personne | `image-du-pdf.ts` |
| La photo de l'attestation d'assurance | fait | `document-commun.ts`, `joindreLAttestation` |
| Les tickets du dossier du comptable | fait | `dossier-comptable-pdf.ts` |
| Les photos et le croquis des fiches de sécurité | fait | `fiche-securite-pdf.ts` |
| Le logo des services à la personne | fait | `attestation-fiscale-pdf.ts` |
| Une facture importée en photo | fait : la page prend le sens de la photo | `lire-piece.ts`, `photoEnPdf` |
| Le plan d'arrosage | passe par le même chemin ; ses 249 photos n'ont aucune étiquette qui tourne, il sort identique | `plan-arrosage-pdf.ts` |

## Ce qui a été fait autrement, et pourquoi

**La correction de ce matin est retirée, et ce que j'en disais était faux.**
J'avais corrigé à l'entrée (l'écran repeignait la photo, le serveur refusait
une photo couchée) en écrivant que corriger dans chaque PDF laisserait le
suivant refaire le défaut. C'était vrai d'un geste recopié huit fois, faux d'un
passage unique qu'un contrôle impose. Et la correction d'entrée laissait les
logos déjà rangés de côté, ce qui demandait de réécrire leurs fichiers.

| | |
|---|---|
| un seul passage pour poser une image dans un PDF | il lit l'étiquette de la photo et la pose debout, angle compris. Les signatures, que l'appli dessine elle-même en PNG, y passent aussi : sans étiquette, elles se posent comme avant |
| la photo se range telle qu'elle arrive | l'écran la montre déjà debout (le navigateur lit l'étiquette) ; le papier la lit maintenant pareil |
| la place du logo n'a pas bougé | elle ne garde que la largeur ; la hauteur se déduit de la photo, lue désormais dans le bon sens |

## Ce que l'audit du 20 décembre a trouvé, et corrigé

Sa question : *« Tout fonctionne ? Pas de rustine ? Pas de doublon ? Rien n'a
cassé ailleurs ? »*

| | Verdict | Ce qui a été fait |
|---|---|---|
| **un doublon, et il était réel** | pendant que ce lot attendait, une autre session a ouvert sur `main` une porte du même nom, `image-du-pdf.ts`, pour une autre raison : pdf-lib lisait certains JPEG au mauvais octet (`ARCHITECTURE.md` §721). Deux portes, deux contrôles | **une seule porte** : elle choisit le lecteur du format ET lit l'étiquette. Les signatures de `main` (fiche de sécurité, attestation du comptable, devis signé) passent par elle. **Un seul contrôle** : celui de `main`, plus strict (PNG et JPEG) ; le mien est retiré |
| pdf-lib a changé sous le lot | `main` l'a remplacé par sa reprise maintenue, `@cantoo/pdf-lib`. Vérifié dans son code : elle ignore aussi l'étiquette, donc la photo n'est pas tournée deux fois | les huit sens, rejoués sur la nouvelle bibliothèque : verts. Le devis rendu et regardé de nouveau : logo et attestation debout |
| deux répétitions dans le calcul du niveau (lot voisin) | le même calcul du rayon écrit deux fois, et deux façons de lire un import | fondus ; le graphe des imports reste identique fichier par fichier |
| une rustine | aucune trouvée | `test-pas-de-pansement`, `test-pas-de-doublon` verts |
| « rien n'a cassé ailleurs » | **la batterie du 21 décembre** : rien de ce lot n'y rougit, le seul rouge venait de la fusion ; la seconde, toute verte (`docs/lot-fusion-sessions-2-3-8.md`) | les suites des PDF, des garde-fous et de la base, les suites navigateur des écrans du logo, types et lint : verts (« Les preuves »). La batterie seule dira le reste |

**Ce que j'avais écrit et qui était faux** : « le contrôle refuse tout autre
chemin pour une photo JPEG ». Il ne voyait pas les PNG, et il doublait celui de
`main`. Il est retiré.

## Ce qui a été refusé

| | Ce qu'il aurait coûté |
|---|---|
| un script qui redresse les fichiers rangés | réécrire des fichiers chez chaque artisan, pour un défaut que la lecture corrige seule |
| redresser à chaque porte d'entrée | sept portes, et la huitième referait le défaut |
| ajouter un outil d'image au serveur | un programme de plus à installer sur chaque espace, pour un calcul de rotation |

## Les preuves

| Contrôle | Ce qu'il tient | Vu rouge |
|---|---|---|
| `test-photos-debout-pdf.ts` (neuf, 11 cas) | les huit sens d'une photo, contre la table de la norme écrite à part : le logo d'une facture, le fond tourné de 20°, l'attestation d'assurance, une facture importée, la règle sous quatre angles ; depuis la revue, le ticket du dossier du comptable, la photo jointe et le fond du croquis de la fiche de sécurité, le logo de l'attestation fiscale, sans connaître leur boîte | oui : la taille, le logo et la page importée, avant la correction ; les huit cas des PDF, tous rouges sur une porte qui ignore l'étiquette (essayé le 20 décembre, puis la porte rendue) |
| `test-image-du-pdf.ts` (de `main`) | une seule porte pour toute image, PNG comme JPEG | vert après la fusion |
| `test-fond-sur-quelles-pages-pdf.ts` | une photo couchée se lit debout et son fond garde son rapport | adapté |
| `test-placer-mon-logo-e2e.ts` | la photo se range avec son étiquette, l'écran la pose debout | adapté ; joué seul le 20 décembre : vert, dans le passage seul du 20 décembre (5 suites sur 5) |
| les suites des PDF et des garde-fous, rejouées après chaque fusion du 20 décembre | 33 suites des PDF (devis, facture, acomptes, attestations fiscale et du comptable, dossier du comptable, fiches de sécurité, plan d'arrosage, import), 19 garde-fous (doublons, pansement, code mort, couches, tirets, niveau), 8 suites pures du document | toutes vertes |
| un devis rendu et regardé | logo et attestation d'une photo couchée, debout tous les deux | |

**Batterie : jouée le 21 décembre avec la fusion des sessions 2, 3 et 8 (744 suites base sur 745, 264 navigateur sur 264, le rouge venu de la fusion et corrigé) ; la seconde, après les corrections de la revue de la fusion, verte aussi (745 sur 745, 264 sur 264) ; sur `main` le 21 décembre : `docs/lot-fusion-sessions-2-3-8.md`.** Le lot touche le devis et la facture : niveau 3.

## La demande

*« Ensuite code »*, sa réponse aux points restés ouverts du lot du fond (les logos déjà rangés couchés, les autres photos posées dans un PDF).

Puis : *« on va jouer une seule batterie pour les 2 lots. Donc tu peux coder ce qu'il y a à coder, corriger ce qu'il y a à corriger, et une fois que tout est prêt, tu attends mon feu vert pour lancer une seule batterie. »*

Puis, le 20 décembre : *« Tout fonctionne ? Pas de rustine ? Pas de doublon ? Rien n'ai casser ailleurs ? »*

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers de la poussée (les deux lots, fusionnés avec `main`) | `git diff --name-only origin/main...HEAD` | 37, dont 15 dans `src/` |
| écrans atteints | `npm run niveau` | 59 ; niveau 3, rayon de 119 points d'entrée |
| fichiers qui embarquent une image dans un PDF, hors de la porte | `git grep -l 'embarquerImage(' -- src ':!src/server/pdf/image-du-pdf.ts'` | 8 |
| appels qui embarquent une image, et appels qui la posent, hors de la porte | `git grep -n 'embarquerImage(' -- src ':!src/server/pdf/image-du-pdf.ts'` et la même avec `dessinerImage(` | 15 et 15 |
| lecteurs de pdf-lib appelés hors de la porte | `git grep -n -e '.embedJpg(' -e '.embedPng(' -- src ':!src/server/pdf/image-du-pdf.ts'` | 0 |
| images de pdf-lib posées ou nommées hors de la porte | `git grep -n 'drawImage(' -- src/server ':!src/server/pdf/image-du-pdf.ts'` et `git grep -n 'PDFImage' -- src ':!src/server/pdf/image-du-pdf.ts'` | 0 et 0 (les `drawImage` de `src/components` et `src/app` sont ceux des toiles du navigateur) |
| tailles RANGÉES lues dans le serveur | `git grep -n -e 'image.width' -e 'image.height' -e 'img.width' -e 'img.height' -e 'logo.width' -e 'logo.height' -- src/server` | 1, dans la porte : c'est d'elle que la taille vue se calcule |
| renvois à la règle d'entrée retirée | `git grep -n -e logoCouche -e REFUS_LOGO_COUCHE -- src scripts` | 0 |
| suites qui importent un fichier du lot | `grep -l -e lib/allure-documents -e lib/exif -e lib/orientation-image -e lib/places-du-papier -e import/lire-piece -e pdf/document-commun -e pdf/image-du-pdf -e pdf/attestation-comptable-pdf -e pdf/attestation-fiscale-pdf -e pdf/dossier-comptable-pdf -e pdf/fiche-securite-pdf -e pdf/plan-arrosage-pdf -e atlas/logo-pret -e reglages/documents/actions -e identite/sap-actions scripts/test-*.ts` | 37, dont 4 suites base (`-db`) et 2 suites navigateur (`-e2e`) |
| JPEG de `public/` qui portent une étiquette qui tourne | `orientationDuJpeg` sur chacun des `git ls-files public` en `.jpg` (script jetable, rejoué le 20 décembre) | 0 sur 249 |
| écrans de l'appli qui importent `lib/exif` | `git grep -l 'lib/exif"' -- src` | 10 (le chemin qui tire désormais `places-du-papier.ts`) |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué |
|---|---|---|---|
| une seule porte d'image vers le PDF, qui lit l'étiquette (`image-du-pdf.ts`) | `git grep -n -e '.embedJpg(' -e '.embedPng(' -- src ':!src/server/pdf/image-du-pdf.ts'` : 0 | `git grep -l 'embarquerImage(' -- src` : 8 fichiers hors de la porte ; `npm run niveau` : 59 écrans | `npx tsx scripts/test-image-du-pdf.ts`, `test-photos-debout-pdf.ts` (11 cas), 33 suites des PDF, toutes vertes ; les écrans : les suites navigateur du logo, le reste à la batterie |
| les signatures passent par `dessinerImage` (devis signé, fiche de sécurité, attestation du comptable) | `git grep -n 'PDFImage' -- src ':!src/server/pdf/image-du-pdf.ts'` : 0 | `git grep -n 'embarquerImage(' -- src/server/pdf` : 3 signatures en PNG, et `src/server/attestation-comptable.ts` qui la lit sans la poser | `test-devis-signe-db.ts`, `test-fiche-securite-db.ts`, `test-attestation-comptable-db.ts` contre une base montée, `test-devis-signe-pdf.ts`, `test-fiche-signee-pdf.ts` : verts |
| chaque PDF calcule la boîte d'une photo sur sa taille vue | `git grep -n -e 'image.width' -e 'img.width' -- src/server` : 1, dans la porte | `git grep -n 'dessinerImage(' -- src` : 15 appels | `test-photos-debout-pdf.ts` relit la boîte autour de l'image peinte pour le dossier du comptable, la fiche de sécurité et l'attestation fiscale ; le plan d'arrosage : ses 249 photos n'ont aucune étiquette, pas d'essai tourné |
| la règle d'entrée retirée (`logoCouche`, la repeinte de `logoPret`, deux refus) | `git grep -n -e logoCouche -e REFUS_LOGO_COUCHE -- src scripts` : 0 | `git grep -l 'logoPret' -- src` : 4 fichiers, les écrans `/reglages/documents/allure`, `/reglages/documents/allure/placer`, `/reglages/identite` | `test-allure-documents-db.ts`, `test-allure-photo-db.ts`, `test-identite-entreprise.ts` contre une base montée : verts ; `npm run test:e2e -- --seulement "placer-mon-logo,allure-de-mes-devis"` : 5 suites sur 5 vertes le 20 décembre (`placer-mon-logo`, `allure-de-mes-devis`, `micro-fiche-client-degage`, `fiche-client-d-aplomb`, `fiche-securite-e2e`), dont « une photo couchée par son téléphone se range avec son étiquette, et l'écran la pose debout » ; les trois écrans ouverts par `npm run voir` : ils s'affichent, sans logo sur le compte de démonstration ; le logo des services à la personne déposé à l'écran : pas vérifié, aucune suite navigateur ne le dépose |
| `tailleDuLogo` rend la taille vue | `git grep -n -e 'logo.width' -e 'logo.height' -- src/server` : 0 | `git grep -l 'tailleDuLogo' -- src` : 5 fichiers | `test-logo-a-sa-place-pdf.ts`, `test-places-du-papier.ts`, `test-places-du-papier-db.ts`, `test-facture-reprend-le-devis-db.ts` : verts |
| `photoEnPdf` prend la forme de la photo vue | `git grep -n 'addPage(\[image' -- src` : 1, celui-ci | `git grep -l 'photoEnPdf' -- src` : la route `/api/pieces-importees` | `test-import-pieces.ts`, `test-photos-debout-pdf.ts` : verts ; la route, au navigateur : pas vérifié ; les pièces déjà importées : restent de côté (« Ce qui reste ouvert ») |
| `poseRangee` réemploie `tourner` de `places-du-papier.ts` | `git grep -n 'Math.sin(' -- src/lib/orientation-image.ts` : 0, plus de formule recopiée | `git grep -l 'lib/exif"' -- src` : 10 écrans tirent désormais `places-du-papier.ts` ; son rayon passe de 112 à 117 points d'entrée (`construireLeGraphe(".").rayon`) | `test-places-du-papier.ts` (84 cas), `test-photos-debout-pdf.ts` (l'orientation 1 rendue valeur pour valeur sous six angles), `test-exif-diagnostic.ts` : verts |
| la nouvelle bibliothèque de `main` sous la porte (`@cantoo/pdf-lib`) | `grep -rn 'orientation' node_modules/pdf-lib/cjs/core/embedders/JpegEmbedder.js` : 0, elle ne tourne rien elle-même | `npm run niveau` : 59 écrans | les huit sens rejoués sur elle (`test-photos-debout-pdf.ts`) ; un devis rendu et regardé : logo et attestation debout |

Et partout : `npx tsc --noEmit` à 0, ESLint sans rien sur les fichiers touchés, `test-pas-de-doublon.ts`, `test-pas-de-pansement.ts`, `test-pas-de-code-mort.ts`, `test-couches.ts` verts.

## La revue indépendante

Une revue pour les deux lots (le skill `revue-des-oublis`), quinze trouvailles ; celles de ce lot :

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| ce que les fichiers rangés deviennent, `src/app/api/pieces-importees/route.ts` | une pièce importée en photo est rangée en PDF le jour même : « rien n'est réécrit » est faux pour elle, elle reste de côté | **vrai, écrit** : `route.ts:70` (`photoEnPdf`) puis `:75` (l'objet rangé est le PDF) ; la réimporter est refusé (`empreintesConnues`, `route.ts:59`). §737, `TODO.md` (ouvert, son choix), `CHANGELOG.md`, `PROJECT_STATE.md`, `HANDOVER.md` |
| une rotation déjà écrite, `git grep -n 'Math.sin' -- src/lib` | `orientation-image.ts` recopiait la formule de `tourner` (`places-du-papier.ts:747`) | **corrigé** : `poseRangee` appelle `tourner` ; même sens et mêmes degrés, lus à `places-du-papier.ts:747` ; le commentaire de `tourner` dit les deux repères. Coût mesuré : 5 points d'entrée de plus pour `places-du-papier.ts` |
| un cas particulier, `src/lib/orientation-image.ts:73` | `if (orientation === 1) return vue` rend ce que le calcul rend | **retiré** ; le cas qui le tenait comparait l'objet (`assert.equal`) : il compare désormais les valeurs, strictement (un -0 se verrait), sous six angles |
| les PDF que `test-photos-debout-pdf.ts` n'éprouvait pas, `git grep -n 'embarquerImage(' -- src` | dossier du comptable, fiche de sécurité (croquis, photo), attestation fiscale, plan d'arrosage : boîte jamais éprouvée avec une photo tournée | **corrigé** : trois cas, qui relisent la boîte autour de l'image peinte (`verifierDebout`), rouges sur une porte dégradée ; le plan d'arrosage écarté : 0 JPEG sur 249 porte une étiquette (compté par `orientationDuJpeg`) |
| les marques laissées dans ce document, `grep -n 'RÉSULTAT_E2E' docs/lot-photos-debout-sur-le-papier.md` | une marque à remplir et une liste de motifs coupée | **corrigé** : le résultat joué (`npm run test:e2e -- --seulement "placer-mon-logo,allure-de-mes-devis,micro-fiche-client-degage,fiche-client-d-aplomb,fiche-securite-e2e"` : 5 sur 5), et la liste entière |
| les nombres des inventaires, rejoués par `grep -l` sur `scripts/test-*.ts` | « 36, dont 4 suites base et 1 navigateur » ne se retrouvait pas | **corrigé** : rejoué, 37 dont 4 `-db` et 2 `-e2e` (la liste compte désormais `places-du-papier`), avec la commande sans barre |
| les écrans touchés regardés, `npm run voir` | `/reglages/documents/allure`, `/reglages/documents/allure/placer`, `/reglages/identite` jamais ouverts | **regardés** le 20 décembre par `npm run voir` : ils s'affichent ; le compte de démonstration n'a pas de logo, la photo couchée à l'écran reste tenue par `test-placer-mon-logo-e2e.ts` |
| les renvois, `grep -n '§708' ARCHITECTURE.md` | « C'est ce que fait le §708 » visait l'ancien numéro, devenu celui de `main` | **corrigé** en §737 ; les autres §708 et §709 relus : ce sont ceux de `main` |
| les pages des documents, `ls -la docs/lot-photos-debout-sur-le-papier.*` | la page `.html` plus vieille que le `.md` | **régénérée** par `node scripts/md-en-page.mjs` (et celle du lot du niveau) |
| ce qu'elle n'a pas pu vérifier | la largeur négative sur `@cantoo/pdf-lib` ; ce que gardent les places déjà enregistrées ; les 249 JPEG de `public/` ; la liste des 33 suites des PDF | la largeur négative : `test-photos-debout-pdf.ts` vert sur `@cantoo`, orientations 2, 4, 5, 7 comprises ; les places : `src/lib/places-du-papier.ts:141`, `x, t, w, a, intensite`, aucune hauteur ; les JPEG : 0 sur 249 ; les 33 suites : rejouées une à une après la fusion, codes de sortie à 0 |

## La mesure

- trouvé par la revue : 9 (sur 15 pour les deux lots ; les 6 autres sont dans `docs/lot-niveau-des-fichiers-d-appli.md`)
- trouvé par le patron après livraison : 0

**Et une faute de la session, à dire** : pendant que les suites navigateur tournaient, une suite base (`test-places-du-papier-db.ts`, qui vide la base) a été jouée à côté. Le compte de démonstration a disparu sous elles, et les trois suites ont rougi à la connexion. Relu dans la base (aucune ligne `demo@atlas.local`), puis rejoué seul. C'est exactement ce que `CLAUDE.md` §5 interdit.

## Ce qui reste ouvert

| | Qui tranche |
|---|---|
| ~~La batterie~~ : jouée le 21 décembre avec la fusion des sessions 2, 3 et 8 (744 suites base sur 745, 264 navigateur sur 264, le rouge venu de la fusion et corrigé) ; la seconde, après les corrections de la revue de la fusion, verte aussi (745 sur 745, 264 sur 264) ; sur `main` le 21 décembre : `docs/lot-fusion-sessions-2-3-8.md` | ~~lui, son feu vert à la seconde~~ : donné, *« Oui mais pas de 3 eme batterie ! »* |
| **Les pièces importées en photo depuis octobre restent de côté** : rangées en PDF le jour de l'import, la photo de côté dans ce PDF ; la réimporter est refusé | **tranché le 21 décembre** (*« Code le redressement »*) : elles se redressent seules, une fois, à l'ouverture de l'accueil (`docs/lot-redresser-les-pieces-couchees.md`) ; le geste « Tourner », pour celles que rien ne trahit, est dessiné (`appli/soignee/tourner-une-piece.html`) |
| Une photo PNG avec une étiquette d'orientation | rare, et pdf-lib ne la lit pas : posée telle qu'elle est rangée. Rien à faire tant qu'aucune n'est vue |
| ~~Le calcul du niveau de risque tient les scripts des planches pour inertes~~ | fait, `docs/lot-niveau-des-fichiers-d-appli.md` |
