# La lecture du JPEG corrigée dans la bibliothèque des PDF

17 décembre 2026.

## La demande

> « Retirer le pansement assumé de `embarquerImage` en corrigeant le défaut là où il est : dans la bibliothèque des PDF. Pas de doublon, que des corrections à la racine, pas de rustine. Après chaque correction, des vérifications pour voir si ça n'a rien cassé ailleurs. »

> « Batterie : tu as mon oui pour la lancer une fois tes vérifications vertes, et pour pousser sur `main` si elle est verte (ma règle du 21 octobre). »

Puis, pendant qu'elle tournait :

> « Ne la ce pas de batterie »

Et ensuite :

> « Si tu as vérifié que tout a été corrigé à la racine, qu'il n'y a pas de rustine, que tu as rejoué dans une vraie base pour voir que rien n'est cassé, alors oui, tu peux lancer la batterie. »

Le prompt entier, tel que tu l'as relayé : `docs/prompt-lecture-jpeg.md`.

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot | `git diff --name-only origin/main...HEAD` | 27 |
| écrans atteints | `npm run niveau` | 56, dont aucun n'est touché dans son code (`git diff --name-only origin/main...HEAD -- src/app src/components` : 0). Ce qui change pour eux est le PDF qu'ils fabriquent, peint page à page plus bas |
| points d'entrée atteints | `npm run niveau` | 114 |
| fichiers qui emploient la bibliothèque des PDF | `git grep -l 'from "pdf-lib"' -- src scripts` | 45, dont 19 dans `src/` |
| fabricants de PDF | `grep -rl 'from "pdf-lib"' src/ \| xargs grep -l "\.save("` | 13 |
| portes qui ouvrent un PDF existant | `grep -rnE "PDFDocument\.load\(\|\.embedPdf\(" src/` | 6 |
| appels de la porte des PDF déposés | `git grep -n "refusDuPdfDepose(" -- src` | 8 : sa définition et 7 appelants |
| portes d'une image vers un PDF | `git grep -nE "\.embedJpg\(\|\.embedPng\(" -- src` | 2, toutes deux dans `embarquerImage` |
| fichiers qui passent par `embarquerImage` | `git grep -l "embarquerImage" -- src` | 9 : sa définition et 8 fichiers qui l'appellent, 14 fois |
| polices chargées hors des polices standard | `grep -rnE "\.embedFont\(" src/ \| grep -v "StandardFonts"` | 20 lignes, dans 8 fichiers |
| fichiers qui importent le fontkit | `git grep -l "@cantoo/fontkit" -- src scripts` | 13 |
| ce qui reste de l'ancien fontkit et de ses paquets | `git grep -n "@pdf-lib/" -- src scripts package.json` | 0 |
| suites sans navigateur qui importent du code des PDF | `git grep -lE '"pdf-lib"\|server/pdf/\|_police-seule\|import/lire-piece\|attestation-comptable"' -- 'scripts/test-*.ts' \| grep -vc -- "-e2e"` | 50, toutes rejouées dans la base après la fusion de `main` |
| suites que `main` a changées depuis le départ du lot | `git diff --name-only 84c14d0...origin/main -- 'scripts/test-*.ts' \| grep -vc -- "-e2e"` | 14, rejouées |
| suites des appelants des portes | `git grep -lE "refusDuPdfDepose\|attestation-deposee\|reglages/actions\|identite/attestation-actions\|vehicules/actions\|fournisseurs/actions\|actions-fournisseurs\|termines/comptable/actions" -- 'scripts/test-*.ts'` | 9, rejouées |
| suites rejouées dans la base après la fusion de `main` | les trois listes ci-dessus mises ensemble (`sort -u` : 70, toutes jouées), et cinq de plus : quatre que le prompt nommait (`test-aucun-tiret`, `test-mentions-legales`, `test-placer-sur-le-vrai-devis-db`, `test-places-du-papier`) et `test-rangement-sauvegarde`, gardée du premier relevé des appelants | 75, toutes vertes |
| PDF peints avant et après | un crochet sur l'enregistrement de chaque PDF, pendant `npm test`, avec l'ancienne bibliothèque puis la reprise | 2 416 PDF, 5 347 pages, 113 suites |
| polices embarquées en sous-ensemble, remesurées avec le fontkit de la reprise | `ls src/server/pdf/polices/*.ttf \| wc -l`, chacune embarquée puis lue par pdfjs | 51 : aucune ne tombe, 49 identiques, Arvo 400 et 700 perdent la fin de leur phrase |
| fabricants qui découpent leurs polices | `grep -rn "subset: true" src/ --include=*.ts \| grep embedFont \| cut -d: -f1 \| sort -u` | 7, qui n'emploient qu'EB Garamond, Inter et Atlas Archive Serif |
| commentaires qui disaient « la bibliothèque refuse » | `grep -rn "pdf-lib refuse\|refuse le caractère" src scripts`, avant correction | 8, et un message d'assertion ; 0 après |
| copies de la fabrique d'un PDF blanc dans les suites | `grep -n "async function pdfDe" scripts/test-*.ts`, avant correction | 3 ; 0 après, une seule dans `scripts/_pdf-blanc.ts` |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué |
|---|---|---|---|
| `pdf-lib` devient sa reprise maintenue, `@cantoo/pdf-lib` 2.11.1, sous le même nom (`package.json:64`) : le JPEG se lit à sa place dans son bloc | dans notre code, `git grep -nE "new DataView\(" -- src` : 9 ; un commentaire, cinq passent `byteOffset`, et les trois qui ne le passent pas lisent ou écrivent un tableau qu'elles viennent de créer, qui commence à zéro (`src/lib/exif.ts:454`, `src/server/pdf/proteger-pdf.ts:134`, `src/lib/lire-zip.ts:33`). Dans la reprise, son lecteur JPEG passe `byteOffset` (`node_modules/pdf-lib/cjs/core/embedders/JpegEmbedder.js:31`) ; `grep -rnE "\.buffer\)" node_modules/pdf-lib/cjs \| grep -v byteOffset` : 8, toutes dans son module PNG. Celle du décodage (`packages/upng/rgba.js:96`) part d'un tableau qu'il vient de créer, et l'entrée y est recopiée d'abord (`packages/upng/decode.js:33`) ; les sept autres sont dans l'encodeur, que la bibliothèque n'appelle pas (`grep -rnE "upng[_a-z0-9]*\.default\.(encode\|quantize\|encodeLL\|compress\|dither)" node_modules/pdf-lib/cjs` hors de `packages/upng` : 0) | `git grep -l 'from "pdf-lib"' -- src scripts` : 45 ; `npm run niveau` : 114 points d'entrée, 56 écrans | `npx tsx scripts/test-image-du-pdf.ts` rouge sur 1.17.1 (2 cas), vert sur la reprise ; `npm test` 723 sur 726 avant et après, les mêmes rouges sans rapport ; 2 416 PDF peints avant et après ; après la fusion de `main`, les 75 suites dans la base `atlas_test_a9`, sous `atlas_app` : vertes |
| le fontkit de la reprise, `@cantoo/fontkit` 2.0.12, remplace `@pdf-lib/fontkit` (11 `import`) | `git grep -n "@pdf-lib/" -- src scripts package.json` : 0 | `git grep -l "@cantoo/fontkit" -- src scripts` : 13 ; `grep -rnE "\.embedFont\(" src/ \| grep -v "StandardFonts"` : 20 lignes dans 8 fichiers | `npx tsx scripts/test-polices-embarquees.ts` 9 sur 9, `test-polices-documents` 31, `test-pdf-du-plan-arrosage`, `test-fiche-securite`, `test-mise-en-demeure`, `test-attestation-fiscale-pdf`, `test-attestation-comptable` 10, `test-attestation-caisse-db` 6 : verts. La mise en demeure et les jours travaillés, qu'aucune suite base n'imprime, composés à part avec les deux bibliothèques : identiques au pixel |
| `embarquerImage` ne copie plus l'image (`src/server/pdf/image-du-pdf.ts:25`) | `git grep -nE "\.embedJpg\(\|\.embedPng\(" -- src` : 2, toutes deux dans `embarquerImage` ; aucune autre copie de compensation dans les fabricants : `git grep -nE "\.slice\(\)" -- src/server/pdf` : 0 | `git grep -l "embarquerImage" -- src` : 9 fichiers, 14 appels | `npx tsx scripts/test-image-du-pdf.ts` : 7 cas, dont 5 rougissent quand on sabote la lecture ; `test-logo-a-sa-place-pdf`, `test-dossier-comptable-pdf` 26, `test-fiche-securite`, `test-import-pieces`, `test-attestation-comptable`, `test-devis-signe-pdf`, `test-fiche-signee-pdf`, `test-contrat-signe-pdf` : verts |
| la porte des PDF déposés refuse un fichier sans `%%EOF` dans son dernier kilo-octet (`src/server/pdf/attestation-deposee.ts:40`) | l'autre porte d'un PDF venu de dehors, `git grep -n "refusDuPdfImporte(" -- src` : la pièce importée, lue par pdfjs, que le lot ne change pas. Les mêmes coupures : 10 refusées sur 12 ; coupé à 99 %, pdfjs lit les deux pages et tout leur texte (essai joué : « 2 page(s) [page 1 \| page 2] ») : rien de perdu. Les quatre autres portes de `grep -rnE "PDFDocument\.load\(\|\.embedPdf\(" src/` ouvrent un PDF que nous venons de fabriquer, ou un PDF déjà passé par l'une des deux | `git grep -n "refusDuPdfDepose(" -- src` : 7 appelants (l'attestation, l'identité, les véhicules, les fournisseurs, ceux de l'arrosage, le comptable deux fois) | `npx tsx scripts/test-attestation-deposee.ts` rouge puis vert, 9 vérifications dont 12 coupures ; `test-identite-entreprise` 9, `test-reglages-action` 4, `test-auth-autorisation` 8, `test-ecritures-declarees`, `test-mise-a-jour-role-db`, `test-cadences-gardees`, `test-garde-doublons`, `test-mise-a-jour-espace` : verts, mais aucune n'entre par l'action d'un appelant (la revue l'a relevé). Les sept rendent le refus tel quel, phrase inchangée (`src/app/reglages/identite/attestation-actions.ts:55` et les six autres, cités dans « La revue indépendante »). Un PDF entier déposé à l'écran : `scripts/test-fournisseurs-devis-e2e.ts:280` et `scripts/test-dossiers-comptables-e2e.ts:249`, dans la batterie. L'identité, les véhicules, le calendrier et l'arrosage : pas vérifié par une suite de leur écran |
| `ouvrirUnePolice` (`scripts/_police-seule.ts`) : une police ouverte par le fontkit de la reprise, pour les suites | `git grep -n "fontkit.create" -- src scripts` : 1, elle | `git grep -l "_police-seule" -- scripts` : 2 | `npx tsx scripts/test-pdf-du-plan-arrosage.ts`, `npx tsx scripts/test-polices-documents.ts` : verts |
| `test-texte-pdf` dit pourquoi l'assainissement reste : la reprise écrit « ? » au lieu de refuser un signe hors WinAnsi | `git grep -n "StandardFonts\." -- src` : 15 lignes dans 3 fichiers. Le dossier du comptable passe tout son texte par `papier()` (`src/server/pdf/dossier-comptable-pdf.ts:177`) ; le jeu d'essai n'écrit qu'une phrase du code ; le document commun mesure des textes avant de les assainir (`src/server/pdf/document-commun.ts:1853`, et la phrase de la signature) : préexistant, dans ce qui reste ouvert | `git grep -l "texte-pdf" -- src scripts` : 8 | `npx tsx scripts/test-texte-pdf.ts` : vert, son premier cas rouge sur 1.17.1 (le refus) |

Et partout : `npx tsc --noEmit` à 0 erreur, `node scripts/verifier-memoire.mjs` cohérent, aucune ligne de pansement ajoutée (`git diff origin/main...HEAD -- src scripts \| grep -cE "^\+.*(pansement assumé\|@ts-ignore\|@ts-expect-error\|eslint-disable\|as any\|!important)"` : 0).

## Le verdict

| | Verdict | Ce que la correction a supprimé | Fichier |
|---|---|---|---|
| Le JPEG lu au mauvais octet | **Corrigé dans la bibliothèque** : `pdf-lib` est désormais sa reprise maintenue, `@cantoo/pdf-lib` 2.11.1, sous le même nom. Aucun `import` touché | la copie de l'image dans `embarquerImage`, et sa ligne de `TODO.md` | `package.json`, `src/server/pdf/image-du-pdf.ts` |
| Les polices en sous-ensemble | **Tombaient avec la reprise, réparé à la racine** : le fontkit de la reprise remplace l'ancien | `@pdf-lib/fontkit` | `package.json`, 11 `import` |
| Les autres lectures au mauvais octet | **Aucune trouvée** dans la reprise, dans son fontkit, ni dans notre code. Chaque porte où nous donnons des octets a son cas : l'image, l'ouverture d'un PDF, la page reprise, la police | rien : des cas ajoutés, pas de code | `scripts/test-image-du-pdf.ts` |
| Un PDF coupé en route, déposé | **La reprise l'ouvrait avec ce qui reste**, et une attestation de deux pages passait avec une seule. Refusé désormais par la règle de la porte | rien : l'ancien refus venait du hasard du lecteur, aucune ligne ne le portait | `src/server/pdf/attestation-deposee.ts` |
| Un caractère hors WinAnsi | **La reprise écrit « ? » au lieu de refuser.** L'assainissement en amont reste, et le test dit maintenant pourquoi | rien : la règle était déjà à sa place | `scripts/test-texte-pdf.ts` |
| Tous les PDF, avant et après | **2 416 PDF peints page à page, 5 347 pages.** 1 167 identiques au pixel ; 1 249 ne changent que par des pointillés qui partent d'un autre point ; aucun texte, aucun chiffre, aucune page ne change. 19 % plus lourds en moyenne | rien | voir « Tous les PDF » |
| Rejoué dans une vraie base | **75 suites, vertes**, après la fusion de `main`, dans une base montée ici et migrée (243 migrations), sous le rôle de l'application | | voir « Les inventaires » |
| La batterie | **verte** : 729 suites base, 254 suites navigateur, la connexion derrière un proxy | | voir « La batterie » |

## Ce qui se passait

La bibliothèque qui fabrique les PDF, dans sa dernière version (1.17.1, mai 2022), lisait un JPEG depuis le début du bloc de mémoire où il est rangé, sans regarder où il commence. Le serveur range les petites images à la suite les unes des autres : un petit logo pouvait manquer à un devis, au hasard. Le lot précédent avait donné à la bibliothèque une copie de l'image : un pansement assumé, parce qu'on ne pouvait pas toucher la bibliothèque. Elle n'est plus maintenue ; sa reprise l'est, et lit l'image à sa place.

## La correction

| | |
|---|---|
| la bibliothèque | `"pdf-lib": "npm:@cantoo/pdf-lib@2.11.1"`, épinglée comme `next` : une bibliothèque qui fabrique des factures ne change pas d'elle-même |
| le fontkit | `@cantoo/fontkit` 2.0.12. Avec l'ancien, la fiche de sécurité, la mise en demeure, les attestations de caisse et fiscale, le plan d'arrosage et les jours travaillés tombaient |
| la porte des images | ne choisit plus que le lecteur du format ; la copie est partie |
| la porte des PDF déposés | refuse un fichier sans `%%EOF` dans son dernier kilo-octet, la marque qu'un PDF est entier (attestation, bilan du comptable, devis d'un fournisseur) |

**Rouge d'abord.** Sur l'ancienne bibliothèque, la copie retirée : `test-image-du-pdf` rouge, 2 cas sur 4 (« SOI not found in JPEG »). Sur la reprise : vert.

## Ce que la reprise change, et ce qu'on en a fait

Son journal des changements n'est pas dans son paquet : les changements ont été relevés sur ses sources, version contre version, pour chaque fonction que nos fichiers emploient.

| | Avant | Après | Ce qui le tient |
|---|---|---|---|
| un caractère hors WinAnsi (police standard) | refus, le devis ne partait pas | « ? » à sa place, sans un mot | `texteDuPapier` avant d'écrire ou de mesurer ; `test-texte-pdf` |
| un PDF coupé en route | refusé 8 fois sur 12 coupures, par hasard du lecteur | accepté 11 fois sur 12 | la porte refuse sans `%%EOF` ; `test-attestation-deposee`, 12 coupures |
| une page reprise dont le cadre ne part pas de zéro | décalée et rognée : le titre d'une facture d'essai disparaissait | posée entière | une pièce importée du dossier du comptable s'y lit mieux |
| un trait pointillé (le cadre de signature d'un devis, les zones du plan de la fiche de sécurité) | ses tirets partent d'un point du trait | d'un autre point : mêmes tirets, décalés le long du trait | rien à tenir : voir « Tous les PDF » |
| le poids d'un PDF | les pages rangées dans la partie compressée | les pages écrites en clair, et une compression un peu moins serrée | 19 % de plus en moyenne, même rendu : voir « Tous les PDF » |

**Ce qui ne change pas, vérifié** : le refus d'un PDF à mot de passe (même message) ; la protection de nos PDF (la reprise ne chiffre ni ne déchiffre que si on le lui demande, jamais ici) ; les dates et les métadonnées ; la longueur des polices (`/Length1`), toujours posée par nous.

## Les quatre points à risque

| | Ce qui a été vérifié | Résultat |
|---|---|---|
| **1. La protection** | `test-devis-non-modifiable` : AES-128, ouverture sans mot de passe, impression oui et retouche non, pages vraiment chiffrées, deux protections du même devis identiques à l'octet. `pdfinfo` sur les jours travaillés : « change:no » | vert |
| **2. Les six portes qui ouvrent un PDF** | voir le tableau suivant | chaque refus tient |
| **3. Factur-X** | 14 factures Factur-X, avant et après (`test-facture-x`, l'émission, les factures de Cause, la plateforme) : le XML `factur-x.xml` identique à l'octet ; le catalogue, les métadonnées PDF/A-3 (mêmes une fois les dates ôtées), l'intention de sortie sRGB, les deux pièces jointes et leurs relations (`Alternative`, `Supplement`) identiques. L'attestation jointe change de poids dans les essais seulement : l'essai la fabrique avec la bibliothèque, alors qu'en vrai c'est le fichier déposé, joint à l'octet (`attestationLue`) | identique |
| **4. Les PDF qui partent ou se figent** | la facture émise (9 PDF), l'avoir et sa facture (12), la facture d'abonnement à Cause (4), la facture envoyée à la plateforme (20) : peints avant et après. Protection inchangée (AES, retouche interdite), polices embarquées les mêmes | identiques au pixel |

| La porte | Son cas | Résultat |
|---|---|---|
| l'attestation déposée (`attestation-deposee.ts`) | pas un PDF ; mot de passe ; trop de pages ; coupé en route (neuf) ; au milieu d'un bloc (neuf) | refus justes |
| l'attestation jointe au devis (`document-commun.ts`) | « un PDF joint ajoute ses pages » | vert |
| la protection (`proteger-pdf.ts`) | les six cas du point 1 | vert |
| Factur-X (`facture-x-pdf.ts`) | `test-facture-x`, `test-facture-x-emission-db` | vert |
| le dossier du comptable, deux fois (`dossier-comptable-pdf.ts`) | une pièce illisible n'empêche pas le dossier de sortir ; la page reprise au milieu d'un bloc (neuf) | vert |

## Tous les PDF

Chaque PDF que les suites base fabriquent a été gardé deux fois : avec l'ancienne bibliothèque, puis avec la reprise. Chacun est peint page à page et comparé au pixel.

| | PDF |
|---|---|
| identiques au pixel | 1 167 |
| seul change le cadre pointillé de signature d'un devis | 1 242 |
| le même cadre, et le nom horodaté que l'essai donne à un contrat d'entretien | 6 |
| seuls changent les pointillés de deux zones du plan de la fiche de sécurité | 1 |
| **total** | **2 416**, soit 5 347 pages, sur 113 suites |

Aucun échec de rendu. Aucun texte, aucun montant, aucun nombre de pages ne change. Six PDF de plus après : ceux des cas ajoutés.

**Les suites base, jouées deux fois pour cette mesure : 723 sur 726, avant comme après.** Avant, trois rouges sans rapport avec les PDF : l'ouverture et la préparation des sessions, et la notification touchée. Après, les deux premiers, et le veilleur pendant une relance, vert quand on le rejoue seul, avec l'ancienne bibliothèque comme avec la nouvelle.

**Le seul changement d'allure : les pointillés.** Le cadre de signature d'un devis, et le cercle et le rectangle pointillés du plan de la fiche de sécurité, ont les mêmes tirets, au même endroit, qui partent d'un autre point du trait. Il faut agrandir pour le voir.

**Les deux fabricants qu'aucune suite base n'appelle**, la mise en demeure et les jours travaillés, ont été composés à part avec les deux bibliothèques : identiques au pixel (3 PDF).

**Le poids.** 19 % de plus en moyenne sur 2 403 paires (41,1 Mo avant, 49,1 Mo après), de 2 % de moins à 176 % de plus. Deux causes :

| | |
|---|---|
| les pages | la reprise écrit chaque page en clair, hors de la partie compressée. Or chaque texte écrit ajoute à sa page un renvoi à sa police : des centaines par page. C'était déjà là, mais compressé. Un document d'essai de 5 pages passe de 46 à 93 Ko |
| la compression | un autre outil, un peu moins serré : les polices du Factur-X, identiques une fois décompressées, pèsent 2 % de plus |

Notre code ne pose aucune limite de poids à un PDF qui part (`grep -nE "taille|length|limite" src/server/courriel/brevo.ts` : 0 ; la seule limite, 15 Mo, vise ce qu'on téléverse, `src/server/upload-limits.ts:4`). Celles de Brevo et de la plateforme : pas vérifié. Le plus lourd des essais, le plan d'arrosage, passe de 658 à 736 Ko.

## Ce que le prompt disait de faux

| Ce qu'il disait | Ce qui est vrai |
|---|---|
| « la reprise dit rester compatible avec `@pdf-lib/fontkit` » | **faux pour une police en sous-ensemble** : six fabricants tombaient (« Cannot read properties of undefined (reading 'pos') ») |
| ses dépendances : `fflate`, `culori`, `node-html-better-parser`, `tslib` | il en manque une : `html-entities`, qu'elle demande sans l'installer elle-même (npm l'installe) |
| « son espace lance `npm ci` » | **seulement quand la mise à jour apporte du code neuf** (`demarrer.sh`, `MISE_A_JOUR = faite`). Une poussée sur `main` en apporte : rien d'autre à faire de ton côté |
| « lis le journal des changements de la reprise » | il n'est pas dans son paquet npm : relevé sur ses sources |

**Et une erreur à moi, corrigée avant livraison.** Mon premier cas pour l'ouverture d'un PDF au milieu d'un bloc restait vert quand je sabotais la lecture : le lecteur de PDF garde le dernier objet de chaque numéro, et le vrai fichier écrasait le leurre posé devant lui. Le leurre est maintenant posé des deux côtés, et les cinq cas sensibles rougissent sous sabotage.

## La revue indépendante

Jouée sur le lot fini et fusionné, par un agent qui n'a lu que le dépôt. Huit trouvailles, toutes vraies une fois lues ; sept corrigées, la huitième jouée par la batterie, verte.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| `git grep -n "refusDuPdfDepose(" -- src`, puis les suites citées pour ses appelants | **vrai** : aucune suite base n'entre par l'action d'un appelant ; `test-vehicules` n'éprouve que des fonctions pures | les sept appelants rendent le refus tel quel (`src/app/reglages/identite/attestation-actions.ts:55`, `src/app/reglages/vehicules/actions.ts:116`, `src/app/reglages/fournisseurs/actions.ts:275`, `src/app/paysage/arrosage/actions-fournisseurs.ts:93`, `src/app/reglages/actions.ts:890`, `src/app/termines/comptable/actions.ts:217` et `:323`), et la phrase existait sur `main` (`git show origin/main:src/server/pdf/attestation-deposee.ts \| grep -n "ne s'ouvre pas"` : ligne 37). Deux suites navigateur déposent un PDF entier par cette porte : `scripts/test-fournisseurs-devis-e2e.ts:280`, `scripts/test-dossiers-comptables-e2e.ts:249` ; elles tournent dans la batterie. L'identité, les véhicules, le calendrier et l'arrosage : pas vérifié par une suite de leur écran |
| `grep -rn "pdf-lib refuse\|refuse le caractère" src scripts` | **vrai** : huit commentaires disaient encore que la bibliothèque refuse un caractère hors WinAnsi, et un message d'assertion aussi | corrigés pour dire « ? » et renvoyer à §725 : `src/server/pdf/document-commun.ts:246`, `:255`, `:265`, `:2079`, `src/server/pdf/facture-pdf.ts:134`, `src/server/pdf/avoir-pdf.ts:26`, `src/lib/euros.ts:15`, `src/lib/texte-pdf.ts:27`, `scripts/test-reduction-pdf.ts:123`. La même commande rend 0 |
| `sed -n 9p HANDOVER.md` | **vrai** : la ligne disait que la bibliothèque refuse | réécrite : « ? » à l'écriture comme à la mesure, et les deux mesures qui échappent encore à l'assainissement (`HANDOVER.md:9`) |
| `sed -n 15p HANDOVER.md` | **vrai** : la ligne décrivait encore la copie de l'image | réécrite : une seule porte, la reprise lit à sa place, `scripts/test-image-du-pdf.ts` refuse toute autre porte (lu : `scripts/test-image-du-pdf.ts:124`). Les entrées datées de `PROJECT_STATE.md` et `TODO.md` d'avant restent : ce sont des historiques |
| `grep -n "fontkit" src/server/pdf/document-commun.ts` | **vrai** : trois commentaires parlaient du découpeur de l'ancien fontkit | **remesuré** sur les 51 polices du dossier, embarquées en sous-ensemble puis lues par pdfjs : plus rien ne tombe, 49 rendus identiques, Arvo 400 et 700 perdent la fin de leur phrase. `subset: false` reste ; commentaires corrigés (`src/server/pdf/document-commun.ts:973`, `:1065`, `:1108`), `src/server/pdf/polices/LISEZ-MOI.md`, `ARCHITECTURE.md` §164 et §725 |
| `npm run voir` sur les écrans de dépôt | **vrai** : aucun écran regardé | leur code ne change pas (`git diff --name-only origin/main...HEAD -- src/app src/components` : 0) et la phrase de refus non plus ; les deux suites navigateur de la première ligne les parcourent dans la batterie. Regardés ou non : dit dans « La batterie » |
| `grep -rn "subset: true" src/ --include=*.ts \| grep embedFont \| cut -d: -f1 \| sort -u` | **vrai** : §725 nommait six fabricants qui découpent, il y en a sept (l'attestation comptable manquait) | corrigé, avec la commande (`ARCHITECTURE.md` §725) |
| `grep -n "async function pdfDe" scripts/test-*.ts` | **vrai** : la même fonction écrite trois fois dans trois suites | une seule, `scripts/_pdf-blanc.ts` ; les trois copies sont parties (même commande : 0). Sous sabotage de la lecture, `test-image-du-pdf` rougit toujours sur ses cinq cas |
| ce qu'elle n'a pas pu vérifier | l'option `throwOnInvalidObject` à la place du `%%EOF` ; le découpeur ; le fontkit dans le serveur bâti ; une pièce coupée acceptée par pdfjs puis reprise ; les limites de poids d'envoi ; le chiffrement de la reprise | **joué par la session** : `throwOnInvalidObject` accepte des coupures à 85, 95 et 99 % et n'en refuse qu'une, donc écarté comme doublon du `%%EOF` ; le découpeur, remesuré (ligne ci-dessus) ; la pièce coupée à 99 % reprise avec ses 2 pages ; le serveur bâti, joué par la construction et les suites navigateur de la batterie. **Pas vérifié** : les limites de Brevo et de la plateforme (`grep -nE "taille\|length\|limite" src/server/courriel/brevo.ts` : 0, aucune chez nous). Le chiffrement de la reprise n'est jamais appelé (`git grep -n "\.encrypt(" -- src` : 0) |

## Ce qui reste ouvert

| | Qui peut le trancher |
|---|---|
| **Préexistant** : la phrase sous la signature (« Signé en ligne par … ») et `ecrireCentre` (`document-commun.ts:1853`) sont mesurées avant d'être assainies. Avec l'ancienne bibliothèque, un nom de signataire comme « Wąs » faisait tomber le PDF du devis signé ; avec la reprise, il sort, centré à la largeur d'un « ? » près | un lot à part, sur ton accord |
| **Préexistant** : un PDF déposé qui s'ouvre sans aucune page fait lever la porte au lieu d'être refusé, avec l'ancienne bibliothèque comme avec la nouvelle | un lot à part, sur ton accord |
| **Révélé par la reprise** : chaque texte écrit ajoute à sa page un renvoi à sa police, et la page ne se compresse plus. Poser la police une fois par page dans nos fabricants rendrait le poids d'avant, ou moins | un lot à part, si le poids gêne un jour ; rien ne le demande aujourd'hui |
| La reprise sait fabriquer elle-même un Factur-X (`embedFacturX`) : pas adopté, notre porte (`enPdfA3`) reste | personne : écarté, rien ne le demande |

## La batterie

Lancée une première fois sur ton « oui » du prompt, puis **arrêtée sur ton message « Ne lance pas de batterie »**, avec tous ses processus. Ce qu'elle avait mesuré avant l'arrêt, sur le lot fusionné avec `main` de ce moment :

| | |
|---|---|
| types, lint, construction, mémoire du dépôt | verts |
| suites base | 726 sur 726 |
| suites navigateur | coupées en route, aucun rouge jusque-là |
| connexion derrière un proxy | pas jouée |

Relancée sur ton second « oui », une fois la racine, les rustines et le rejeu dans la base vérifiés, sur le lot entier (`b7e80a3`, `main` à `418dd41`, qui n'a pas bougé pendant la mesure) : **verte**.

| | |
|---|---|
| types, lint, construction, mémoire du dépôt, fournisseurs d'IA | verts |
| suites base | **729 sur 729** |
| suites navigateur | **254 sur 254**, dont les deux qui déposent un PDF entier par la porte : le bilan du comptable, 12 pages (« le bilan du comptable s'ajoute, s'ouvre et se retire »), et le devis d'un fournisseur, 5 pages (« un PDF de cinq pages se garde et s'ouvre, ses cinq pages peintes ») |
| connexion derrière un proxy | réussie, l'écran des chantiers s'affiche |

**Les écrans de dépôt, pas ouverts à la main** : leur code ne change pas, ni la phrase de refus, et les deux suites ci-dessus les parcourent avec un vrai PDF. Ce qui change sous tes yeux, c'est le PDF que l'appli fabrique : il a été regardé page à page, 2 416 fois (« Tous les PDF »).

## La mise en ligne

Poussé sur `main` le 17 décembre (`418dd41..48b094d`), le garde-fou d'accord.

| | |
|---|---|
| app.cause.fr | sert **`48b094d`** : `https://app.cause.fr/api/health/banc` dit « 17/12/2026 13:33, 48b094de3b88, main », `live` et `ready` à 200. La mise en ligne a joué les migrations, basculé, puis vérifié l'adresse publique elle-même |
| ton espace d'essai | **éteint** : sa fiche date du 10 décembre. Rallumé, il prend `main` tout seul |
| les paquets | `npm audit` : aucune alerte sur la reprise ni sur ses dépendances (10 alertes modérées, toutes ailleurs) |

## La mesure

- trouvé par la revue : 8, toutes vraies une fois lues ; 7 corrigées, la huitième (les écrans de dépôt) jouée par la batterie, verte
- trouvé par le patron après livraison : 0
