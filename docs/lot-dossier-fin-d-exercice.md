# Un dossier ne passe plus la fin de l'exercice, et votre comptable range par exercice

15 décembre 2026, le soir. Votre consigne : *« eh bien continue de faire ce qu'il reste à faire »*. Trouvé en vérifiant l'aspect comptable, juste après le dossier arrêté figé (`docs/lot-dossier-arrete-fige.md`).

## Ce qui est corrigé

| | Ce qui se passait | Ce qui se passe | Où |
|---|---|---|---|
| **Un dossier à cheval sur deux exercices** | arrêté le 15 janvier depuis le 1er décembre, il mêlait dans un seul FEC deux exercices que votre comptable clôt séparément | l'aperçu et l'arrêt le refusent : « Un dossier ne passe pas la fin de votre exercice. Arrêtez celui-ci au 31 décembre 2026. » | `refusDExercice`, `src/lib/pour-mon-comptable.ts` |
| **La date proposée à l'écran** | aujourd'hui, toujours ; en janvier, elle aurait mené droit au refus | aujourd'hui, ou la fin de l'exercice si elle est passée. Ce que l'écran propose, le serveur l'accepte | `finProposee`, lue par `ArretDuDossier.tsx` |
| **Une société close hors du 31 décembre** | son premier dossier part du 1er janvier, et pouvait passer sa fin d'exercice | l'écran lui propose d'arrêter d'abord à cette fin (le 30 juin pour une société close en juin), le suivant part du lendemain | la même règle, sur `mois_fin_exercice` |

Seule la date déjà proposée dans la case « Au » change, et seulement quand le dossier en cours passe la fin de l'exercice. Aucun mot, aucune place ne bouge.

## Chez votre comptable : le rangement par exercice

Votre planche du 8 décembre, déjà validée : *« rangé comme dans son logiciel : l'exercice, puis… »*.

| | Ce qu'elle voit |
|---|---|
| **Sous le nom du client** | « SARL, exercice clos le 31 mars. », ou « Exercice clos le 31 décembre. » sans forme juridique |
| **Plusieurs exercices** | ils s'alignent au-dessus des dossiers (« 2026 », ou « 2025-2026 » pour un exercice décalé), le plus récent choisi. Un seul exercice : rien de plus à l'écran |
| **Un exercice choisi** | ses dossiers seulement ; le dossier en cours se lit dans l'exercice où il commence. L'adresse garde l'exercice : un lien gardé rouvre le même |
| **Un ancien dossier à cheval** (arrêté avant ce lot) | il se range dans les deux exercices qu'il touche, pour ne manquer à aucun bilan |

Le mot « mois » de la planche reste « dossier », comme au lot B1 : un dossier couvre la période que vous choisissez.

## Ce qui a été fait en plus, et pourquoi

| | Pourquoi |
|---|---|
| **Trois cas de la suite base et la suite navigateur ne rougissent plus au 1er janvier** | ils arrêtaient un dossier « d'hier à aujourd'hui ». Le 1er janvier, hier est dans l'exercice d'avant : ils auraient rougi chaque année, sans défaut du produit. Les cas base prennent un exercice qui finit à six mois d'aujourd'hui ; la suite navigateur tient sur aujourd'hui seul ce jour-là |

## Comment c'est éprouvé

| Suite | Ce qu'elle tient |
|---|---|
| `test-pour-mon-comptable.ts` | le refus et la date proposée, y compris le 30 juin et le 29 février ; ce que l'écran propose, le serveur l'accepte. **Rouge avant** |
| `test-dossiers-comptables-db.ts` | l'aperçu et l'arrêt refusent un dossier du 1er décembre 2025 au 15 janvier 2026, rien n'est rangé ; une société close au 30 juin. **Rouge contre l'ancien composeur**, qui rangeait le dossier à cheval |
| `test-dossiers-comptables-e2e.ts` | à l'écran : un dossier en cours depuis le 1er décembre 2024 propose « Au 31 décembre 2024 », l'aperçu s'ouvre, et une date au-delà affiche le refus |
| `test-acces-comptable.ts`, `test-acces-comptables-db.ts` | le nom des exercices, leur ordre, l'ancien dossier à cheval rangé dans les deux, la forme et la clôture de chaque client. **Rouge avant** |
| `test-acces-comptable-e2e.ts` | chez votre comptable : « 2020 » et « 2019 », le plus récent choisi, un appui sur l'autre change la liste et l'adresse |

**La batterie entière**, le 15 décembre : 709 suites base sur 709, 244 suites navigateur sur 244, la connexion derrière un proxy, au vert. Sur `main` le jour même.

## Ce qui reste, et qui le tranche

| | Qui |
|---|---|
| **Un règlement retiré après l'arrêt du dossier qui l'a rangé** : une écriture d'annulation au dossier suivant (ma recommandation), ou un refus. Toujours en attente de votre choix (`docs/lot-dossier-arrete-fige.md`) | **vous** |
| Le reste du lot B chez votre comptable : la recherche d'une pièce, « Nouveau depuis votre passage », le dossier en .zip (ouvrir une pièce depuis l'en cours : fait le même jour, `docs/lot-ouvrir-une-piece-en-cours.md`) | Cause, votre planche du 8 décembre est déjà validée |
