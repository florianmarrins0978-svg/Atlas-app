# Avant l'envoi, toute ligne de la facture se retire et son prix se change

**Le 17 décembre 2026.** Chaque affirmation porte le fichier qui la fonde ou
la commande jouée.

**État : codé, suites du lot vertes contre une base montée (base et
navigateur), la batterie entière attend son « oui ».** Niveau 3 (l'argent,
`npm run niveau`). Les chiffres sont en §4.

## La demande

> « Ce que je veux, c'est que avant d'envoyer la facture, je puisse supprimer des lignes si je le souhaite et je puisse modifier le prix des lignes si je le souhaite. Et qu'en fonction de si je supprime une ligne ou si je modifie le prix, que le total bouge en conséquence. Pas de rustine ! Corrige tout à la racine, vérifie chaque ligne tape sur base de teste réel pas inventé ! Vérifie que ce que tu modifie ne casse rien ailleurs »

Elle suit ses questions du même jour : *« Il faut la possibilité de pouvoir
supprimer la ligne qui n'a pas été faite. Est-ce que l'on peut modifier le prix
d'une tâche sur la facture ? Si je supprime le prix d'une tâche de ma facture,
est-ce que le total change en conséquence ? »*

Elle remplace sa règle du 9 septembre 2026 : *« le devis ne se réécrit pas,
seulement la case travaux supplémentaires ; le reste, impossible de les
modifier »* (`ARCHITECTURE.md` §326). Le devis lui-même ne bouge toujours pas
(`trg_devis_immuable`) : c'est sa recopie sur la facture en brouillon qui se
corrige.

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot | `git diff --name-only origin/main...HEAD` | 27 |
| écrans atteints | `npm run niveau` | 87 (les écrans à adresse variable, comme la facture d'un chantier, n'y sont pas nommés) |
| ce qui interdisait de corriger une ligne du devis, sur `main` | `git grep -n "seulesLesLignesCorrigeables(\|ligneSeCorrige(" origin/main -- src \| grep -v "function "` | 7 : quatre `WHERE` du dépôt (`majLigneDeFacture`, `retirerLignesDeFacture`, `lierEnForfaitSurLaFacture`, `delierLeForfaitDeLaFacture`), trois emplois dans l'écran |
| noms supprimés encore cités | `git grep -n "seulesLesLignesCorrigeables\|ligneSeCorrige\|prixToujours\|lignes-corrigeables" -- src scripts` | 2, deux commentaires qui racontent le changement (`bloc-de-la-ligne.ts:6`, `factures.ts:1136`) |
| qui appelle les quatre fonctions du dépôt, dans `src/` | `git grep -l "majLigneDeFacture\|retirerLignesDeFacture\|lierEnForfaitSurLaFacture\|delierLeForfaitDeLaFacture" -- src` | 3 : le dépôt, `facture/actions.ts`, l'écran |
| suites base qui appellent ces fonctions | la même commande, `-- scripts` | 15 |
| suites sans navigateur qui lisent ou importent un fichier touché | `git grep -l "TravauxSupplementairesClient\|DevisCompletClient\|travaux-supplementaires/page\|facture/actions\|repositories/factures\|detail-de-ligne\|bloc-de-la-ligne\|lignes-corrigeables\|fiches-mode-emploi\|CroixDeLaLigne" -- 'scripts/test-*.ts' \| grep -v -- "-e2e.ts"` | 64 |
| suites navigateur qui ouvrent l'écran des lignes de la facture | `git grep -l "travaux-supplementaires\|ajouter-travaux-supplementaires" -- 'scripts/*-e2e.ts'` | 12 |
| suites navigateur du devis qui touchent la croix ou « Retirer » | `comm -12 <(git grep -l "devis-complet" -- 'scripts/*-e2e.ts' \| sort) <(git grep -lE "croix-ligne\|\"Retirer\|'Retirer\|/Retirer" -- 'scripts/*-e2e.ts' \| sort)` | 9, plus `test-retirer-sans-casser-le-lien-e2e` (qui ouvre le devis complet et retire) |
| fiches d'aide qui citent la croix | `git grep -n "croix-ligne\|<CroixDeLaLigne" -- src/lib/fiches-mode-emploi` | 4 |
| gestes de l'écran qui changent le total et rendent « dont main d'œuvre » | `grep -n "tenirLaMainDoeuvre(" TravauxSupplementairesClient.tsx` | 3 : la croix, une case qui quitte, la catégorie retirée |
| écrans regardés | `npm run voir -- /chantiers/<id>/facture/travaux-supplementaires --large` (une facture en brouillon née d'un devis, quatre lignes du devis : chacune a sa case de prix et sa croix, le total suit) et `npm run voir -- /chantiers/<id>/devis-complet --large` (la croix à la même place, sur une ligne ouverte vide : les deux lignes posées à la main en base pour l'essai n'étaient plus là à l'ouverture, un état fabriqué ne vaut pas un geste, et les 10 suites du devis jouent la croix par son geste), sur la version bâtie servie avec le profil des suites | 2 |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué |
|---|---|---|---|
| la garde des lignes retirée des quatre `WHERE` du dépôt (`src/server/repositories/factures.ts`) | `git grep -n "supplement, true" -- src/server` : 0 ; la seule garde qui reste est `factureEncoreEnBrouillon` et le trigger de 0018 | `git grep -l "majLigneDeFacture\|retirerLignesDeFacture\|lierEnForfaitSurLaFacture\|delierLeForfaitDeLaFacture" -- src scripts` : 3 fichiers de `src/`, 15 suites | `test-travaux-supplementaires-db` rouge (13 sur 16) puis vert (16 sur 16) ; `test-lier-en-forfait-facture-db` rouge (2 échecs) puis vert ; `test-facture-sans-devis-db` 21 sur 21 ; les 15 suites, une à une |
| une facture émise ne bouge toujours pas | `git grep -n "trg_lignes_facture_immuable" -- drizzle` | les mêmes | `test-travaux-supplementaires-db`, « UNE FACTURE PARTIE NE SE RETOUCHE PLUS » ; `test-facture-sans-devis-db`, la ligne d'une facture émise |
| une ligne d'une autre facture ne se touche pas depuis celle-ci (le `WHERE` porte la facture ET la ligne) | les quatre fonctions, lues : `factures.ts:1354`, `:1439`, `:1480`, `:1543` | les mêmes | `test-travaux-supplementaires-db`, « une ligne d'une AUTRE facture ne se touche pas depuis celle-ci » |
| « dont main d'œuvre » tenu sous le total (`mainDoeuvreTenueSousLeTotal`) | `git grep -n "montantMainDoeuvreValide(" -- src/server` : 2, la saisie (`factures.ts:1713`) et la borne neuve (`factures.ts:1743`) ; le papier (`facture-pdf.ts:175`) et l'écran de la facture lisent le montant gardé sans le borner : la borne posée à l'écriture les sert tous | `git grep -ln "mainDoeuvreHt" -- src` : 10 fichiers | `test-travaux-supplementaires-db`, « DONT MAIN D'ŒUVRE RESTE UNE PART DU TOTAL » (900, puis 300, puis 200, puis 200) ; `test-corriger-la-facture-e2e`, case 5 (400 à l'écran et en base) ; `test-papier-facture-db`, `test-facture-x-emission-db` |
| un forfait garde la provenance de ses lignes | `grep -n "supplement" src/server/pdf/document-commun.ts` : le papier sépare les blocs par `supplement` | `lierEnForfaitFactureAction`, l'écran | `test-lier-en-forfait-facture-db` (le mélange refusé, deux lignes du devis liées puis déliées) ; `test-lier-en-forfait-facture-e2e` |
| `lignes-corrigeables.ts` devient `bloc-de-la-ligne.ts`, `ligneSeCorrige` part | les noms supprimés : 2 commentaires, voir l'inventaire | `git grep -l "bloc-de-la-ligne" -- src scripts` : le dépôt, l'écran, la page, `schema.ts` (un commentaire), sa suite | `test-bloc-de-la-ligne` 4 sur 4 ; `npx tsc --noEmit` à 0 |
| l'écran : un seul balisage de rangée (`rangee()`) pour les deux blocs, cases et croix partout | `grep -n 'Prix unitaire ${nature}' TravauxSupplementairesClient.tsx` : 1, une seule case de prix pour les deux blocs ; le montant reste un texte, il se calcule (`:895`) | les 12 suites navigateur de cet écran | les 12, vertes (dans les 22 ci-dessous) ; `test-corriger-la-facture-e2e` rouge sur le code de `main` (1 sur 6), vert sur le lot (6 sur 6) |
| la croix extraite du devis (`CroixDeLaLigne`) | `git grep -n 'aria-label={`Retirer' -- src` : 16 autres boutons « Retirer ». Deux retirent une ligne d'une autre pièce, lus : le brouillon de la dictée (`BrouillonSection.tsx:723`, un × dessiné de 32 px) et le contrat d'entretien (`ContratClient.tsx:373`, un « − » doré) ; d'autres écrans, d'autres dessins, gardés hors de ce lot. Les quatorze autres retirent autre chose qu'une ligne (un mot, une fiche, une absence, un règlement, leur libellé le dit), et `LigneRetirable` est le glissement, un autre geste | `git grep -l "CroixDeLaLigne" -- src` : les deux écrans ; la fiche d'aide « Retirer une ligne du devis » | les 9 suites du devis et `test-retirer-sans-casser-le-lien-e2e`, vertes ; `test-mode-emploi` **rouge sur ce lot** (la fiche cherchait la croix dans l'écran du devis), corrigé, puis vert 39 sur 39 |
| l'option `prixToujours` retirée de `detail-de-ligne.ts` | `git grep -n "prixToujours" -- src scripts` : 0 | `git grep -l "detail-de-ligne" -- src scripts` | `test-detail-de-ligne` vert |
| la liste des lignes visibles mémorisée (le compilateur React renonçait à l'écran) | `npx eslint` sur les fichiers touchés : 3 erreurs `preserve-manual-memoization` nées du lot, 0 après | l'écran seul | ESLint à 0 ; les suites de l'écran rejouées après la correction |
| deux fiches d'aide : le forfait (la phrase « celles du devis accepté restent comme elles sont » était devenue fausse), et la fiche neuve « Retirer une ligne de la facture, ou changer son prix » | `git grep -n -i "restent comme elles sont\|intouchable" -- src/lib/fiches-mode-emploi` : 0 | l'assistant, qui les lit | `test-mode-emploi` 39 sur 39, deux questions neuves comprises |

Et partout : `npx tsc --noEmit` à 0, ESLint à 0 sur les fichiers touchés,
`verifier:memoire` vert, et les gardes du dépôt vertes (`test-pas-de-doublon`,
`test-pas-de-pansement`, `test-pas-de-code-mort`, `test-couches`,
`test-aucun-tiret`, `test-aucune-fleche`, `test-chiffre-dans-la-case`,
`test-nom-cause`, `test-todo-sans-titre-menteur`, `test-une-seule-recherche`,
`test-chartes-lisibles`).

---

## 1. Ce qui se passait

Sur une facture née d'un devis, l'écran des lignes (« Travaux en plus »)
dessinait les lignes du devis en texte, sans case ni croix, et le dépôt les
excluait de ses écritures : quatre `WHERE` portaient
`seulesLesLignesCorrigeables` (`factures.ts` sur `main` : 1387, 1469, 1518,
1575). Changer un prix ou retirer une ligne du devis ne touchait donc aucune
ligne, sans erreur. La seule façon d'enlever une ligne non faite était d'en
ajouter une négative.

Vu rouge avant toute correction, contre une base montée :

| Suite | Sur le code de `main` |
|---|---|
| `test-corriger-la-facture-e2e` (neuve, son geste au navigateur) | 1 sur 6 : « le prix de la ligne du devis n'est pas une case », « une ligne du devis n'a pas sa croix » |
| `test-travaux-supplementaires-db` (cas réécrits) | 13 sur 16 : le prix refusé (« elle vient du devis »), 0 ligne retirée, `mainDoeuvreHt` absent |
| `test-lier-en-forfait-facture-db` (cas réécrits) | 2 échecs |

## 2. La correction, à la racine

| | Fichier | Ce que la correction a supprimé |
|---|---|---|
| la garde des lignes quitte l'écriture : le `WHERE` ne porte plus que la facture et la ligne ; la seule garde est le brouillon | `src/server/repositories/factures.ts` | `seulesLesLignesCorrigeables` et ses quatre emplois |
| la règle dit le bloc d'une ligne, plus son droit | `src/lib/bloc-de-la-ligne.ts` (ex `lignes-corrigeables.ts`) | `ligneSeCorrige` |
| une seule rangée pour les deux blocs : cases, croix, `Lier` | `TravauxSupplementairesClient.tsx`, `rangee()` | le second balisage (les lignes du devis en `<span>`), `TexteMisEnForme` et `detailDeLaLigne` sur cet écran |
| une seule croix pour le devis et la facture | `src/components/atlas/CroixDeLaLigne.tsx` | la croix et son long commentaire, recopiés dans `DevisCompletClient.tsx` |
| le retrait passe par le tiroir (« Annuler » six secondes), comme sur le devis | `useRetraits`, `TiroirDesRetires` | rien : la croix n'existait pas sur cet écran |
| « dont main d'œuvre » tenu sous le total, dans la transaction de l'écriture | `mainDoeuvreTenueSousLeTotal` (`factures.ts`), `tenirLaMainDoeuvre` (l'écran) | rien n'avait à partir : la borne n'existait qu'à la saisie, et le geste qui la rend nécessaire est neuf |
| un forfait garde la provenance de ses lignes ; le mélange se refuse | `lierEnForfaitSurLaFacture` | la garde qui refusait toute ligne du devis |
| `prixToujours` | `src/lib/detail-de-ligne.ts` | l'option, morte une fois chaque ligne en cases |
| la liste des lignes visibles mémorisée | l'écran | les trois avertissements du compilateur React que le lot avait fait naître |
| l'aide de l'appli | `src/lib/fiches-mode-emploi/facture.ts`, `devis.ts` | la phrase « celles du devis accepté restent comme elles sont » ; la preuve de la croix, déplacée vers `CroixDeLaLigne` |

**Ce qui n'a pas changé, et protège toujours** : une facture émise refuse toute
écriture (`factureEncoreEnBrouillon`, et `trg_lignes_facture_immuable`,
`drizzle/0018_factures.sql:139`). Aucune migration.

## 3. Fait autrement, et pourquoi

- **La garde n'a pas été gardée « par prudence » à côté du geste neuf.** Garder
  `seulesLesLignesCorrigeables` et ajouter une porte pour les lignes du devis
  aurait fait deux règles pour une question (le brouillon) : une rustine.
- **Le bouton d'entrée dit toujours « Travaux en plus »** (`FactureClient.tsx:1054`).
  Une demande d'affichage change le texte, et le texte se décide avec lui : sa
  question est en §5.
- **« dont main d'œuvre » ne fait que tenir sous le total.** Le suivre ligne à
  ligne demande le drapeau de la main d'œuvre sur `lignes_facture`, une
  migration : sa décision (§5).

## 4. Les chiffres

| | Résultat |
|---|---|
| suites base qui emploient un fichier touché | 64 sur 64, une à une, contre PostgreSQL et Redis montés |
| suites navigateur des écrans touchés | 22 sur 22 (12 de l'écran des lignes de la facture, 10 du devis), puis les 13 de l'écran de la facture rejouées sur le code final |
| la suite neuve | `test-corriger-la-facture-e2e` : 1 sur 6 sur le code de `main`, 6 sur 6 sur le lot |
| la batterie entière | **pas jouée** : niveau 3, elle attend son « oui » |
