# Avant l'envoi, toute ligne de la facture se retire et son prix se change

**Le 17 décembre 2026.** Chaque affirmation porte le fichier qui la fonde ou
la commande jouée.

**État : codé, suites du lot vertes contre une base montée (base et
navigateur), la batterie entière attend son « oui ».** Niveau 3 (l'argent,
`npm run niveau`). Les chiffres sont en §4.

**Ce que la revue a ajouté** : un acompte déjà reçu pouvait dépasser le total
une fois une ligne retirée, et la facture partait avec « Net à payer 0,00 € ».
L'envoi le refuse désormais, avec une phrase qui dit quoi corriger (§2).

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
| fichiers du lot | `git diff --name-only origin/main...HEAD` | 29, dont les deux anciens chemins (`lignes-corrigeables.ts` et sa suite) : git n'y voit pas un renommage, le contenu ayant trop changé |
| écrans atteints | `npm run niveau` | 87 (les écrans à adresse variable, comme la facture d'un chantier, n'y sont pas nommés) |
| ce qui interdisait de corriger une ligne du devis, sur `main` | `git grep -n "seulesLesLignesCorrigeables(\|ligneSeCorrige(" origin/main -- src \| grep -v "function "` | 7 : quatre `WHERE` du dépôt (`majLigneDeFacture`, `retirerLignesDeFacture`, `lierEnForfaitSurLaFacture`, `delierLeForfaitDeLaFacture`), trois emplois dans l'écran |
| noms supprimés encore cités | `git grep -n "seulesLesLignesCorrigeables\|ligneSeCorrige\|prixToujours\|lignes-corrigeables" -- src scripts drizzle` | 3 : deux commentaires qui racontent le changement (`bloc-de-la-ligne.ts:6`, `factures.ts:1136`), et le commentaire de colonne d'une migration déjà passée (`drizzle/0086_facture_sans_devis.sql:38`), laissé tel quel (§3) |
| qui appelle les quatre fonctions du dépôt, dans `src/` | `git grep -l "majLigneDeFacture\|retirerLignesDeFacture\|lierEnForfaitSurLaFacture\|delierLeForfaitDeLaFacture" -- src` | 3 : le dépôt, `facture/actions.ts`, l'écran |
| suites base qui appellent ces fonctions | la même commande, `-- scripts` | 15 |
| suites sans navigateur qui lisent ou importent un fichier touché | `git grep -l "TravauxSupplementairesClient\|DevisCompletClient\|travaux-supplementaires/page\|facture/actions\|repositories/factures\|detail-de-ligne\|bloc-de-la-ligne\|lignes-corrigeables\|fiches-mode-emploi\|CroixDeLaLigne" -- 'scripts/test-*.ts' \| grep -v -- "-e2e.ts"` | 64 |
| suites navigateur qui ouvrent l'écran des lignes de la facture | `git grep -l "travaux-supplementaires\|ajouter-travaux-supplementaires" -- 'scripts/*-e2e.ts'` | 13, la suite neuve comprise |
| suites navigateur des écrans de la facture (lignes, envoi, règlements) | `grep -l "/facture\b\|envoyer-la-facture\|reglement-recu\|travaux-supplementaires" scripts/*-e2e.ts \| grep -v "scripts/_"` | 25 |
| qui envoie une facture, dans `src/` | `git grep -n "emettreFacture(" -- src \| grep -v "function emettreFacture"` | 3 : l'envoi (`actions.ts:150`), l'Urssaf (`actions.ts:192`), le passage d'entretien (`contrats-entretien.ts:570`) |
| qui compare les règlements reçus au total à l'envoi | `git grep -n "refusDesReglementsAuDelaDuTotal(" -- src` | 3 : la règle (`acomptes-facture.ts:181`), l'envoi (`factures.ts:2646`), la facture électronique (`facture-x.ts:197`) |
| suites base qui envoient une facture ou lisent ses règlements | `git grep -l "lib/acomptes-facture\|lib/facture-x\"\|emettreFacture(\|envoyerALUrssaf\|emettreFactureAction" -- 'scripts/test-*.ts' \| grep -v -- "-e2e.ts"` | 54 |
| suites navigateur du devis qui touchent la croix ou « Retirer » | `comm -12 <(git grep -l "devis-complet" -- 'scripts/*-e2e.ts' \| sort) <(git grep -lE "croix-ligne\|\"Retirer\|'Retirer\|/Retirer" -- 'scripts/*-e2e.ts' \| sort)` | 9, plus `test-retirer-sans-casser-le-lien-e2e` (qui ouvre le devis complet et retire) |
| fiches d'aide qui citent la croix | `git grep -n "croix-ligne\|<CroixDeLaLigne" -- src/lib/fiches-mode-emploi` | 4 |
| gestes de l'écran qui changent le total et rendent « dont main d'œuvre » | `grep -n "tenirLaMainDoeuvre(" TravauxSupplementairesClient.tsx` | 4 lignes : la définition (`:307`) et trois appels, la croix (`:331`), une case qui quitte (`:539`), la catégorie retirée (`:646`) |
| écrans regardés | `npm run voir -- /chantiers/<id>/facture/travaux-supplementaires --large` (une facture en brouillon née d'un devis, quatre lignes du devis : chacune a sa case de prix et sa croix, le total suit) et `npm run voir -- /chantiers/<id>/devis-complet --large` (la croix à la même place, sur une ligne ouverte vide : les deux lignes posées à la main en base pour l'essai n'étaient plus là à l'ouverture, un état fabriqué ne vaut pas un geste, et les 10 suites du devis jouent la croix par son geste), sur la version bâtie servie avec le profil des suites | 2 |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué |
|---|---|---|---|
| la garde des lignes retirée des quatre `WHERE` du dépôt (`src/server/repositories/factures.ts`) | `git grep -n "supplement, true" -- src/server` : 0 ; la seule garde qui reste est `factureEncoreEnBrouillon` et le trigger de 0018 | `git grep -l "majLigneDeFacture\|retirerLignesDeFacture\|lierEnForfaitSurLaFacture\|delierLeForfaitDeLaFacture" -- src scripts` : 3 fichiers de `src/`, 15 suites | `test-travaux-supplementaires-db` rouge (13 sur 16) puis vert (16 sur 16) ; `test-lier-en-forfait-facture-db` rouge (2 échecs) puis vert ; `test-facture-sans-devis-db` 21 sur 21 ; les 15 suites, une à une |
| une facture émise ne bouge toujours pas | `git grep -n "trg_lignes_facture_immuable" -- drizzle` | `git grep -l "majLigneDeFacture\|retirerLignesDeFacture\|lierEnForfaitSurLaFacture\|delierLeForfaitDeLaFacture" -- src scripts` : les mêmes 3 fichiers de `src/` et 15 suites | `test-travaux-supplementaires-db`, « UNE FACTURE PARTIE NE SE RETOUCHE PLUS » ; `test-facture-sans-devis-db`, la ligne d'une facture émise |
| une ligne d'une autre facture ne se touche pas depuis celle-ci (le `WHERE` porte la facture ET la ligne) | les quatre fonctions, lues : `factures.ts:1354`, `:1439`, `:1480`, `:1543` | `git grep -l "majLigneDeFacture\|retirerLignesDeFacture\|lierEnForfaitSurLaFacture\|delierLeForfaitDeLaFacture" -- src scripts` : les mêmes 3 fichiers de `src/` et 15 suites | `test-travaux-supplementaires-db`, « une ligne d'une AUTRE facture ne se touche pas depuis celle-ci » |
| « dont main d'œuvre » tenu sous le total (`mainDoeuvreTenueSousLeTotal`) | `git grep -n "montantMainDoeuvreValide(" -- src/server` : 2, la saisie (`factures.ts:1713`) et la borne neuve (`factures.ts:1743`) ; le papier (`facture-pdf.ts:175`) et l'écran de la facture lisent le montant gardé sans le borner : la borne posée à l'écriture les sert tous | `git grep -ln "mainDoeuvreHt" -- src` : 10 fichiers | `test-travaux-supplementaires-db`, « DONT MAIN D'ŒUVRE RESTE UNE PART DU TOTAL » (900, puis 300, puis 200, puis 200) ; `test-corriger-la-facture-e2e`, case 5 (400 à l'écran et en base) ; `test-papier-facture-db`, `test-facture-x-emission-db` |
| un forfait garde la provenance de ses lignes | `grep -n "supplement" src/server/pdf/document-commun.ts` : le papier sépare les blocs par `supplement` | `lierEnForfaitFactureAction`, l'écran | `test-lier-en-forfait-facture-db` (le mélange refusé, deux lignes du devis liées puis déliées) ; `test-lier-en-forfait-facture-e2e` |
| `lignes-corrigeables.ts` devient `bloc-de-la-ligne.ts`, `ligneSeCorrige` part | `git grep -n "seulesLesLignesCorrigeables\|ligneSeCorrige\|prixToujours\|lignes-corrigeables" -- src scripts drizzle` : 3, deux commentaires et la migration 0086 (voir l'inventaire) | `git grep -l "bloc-de-la-ligne" -- src scripts` : le dépôt, l'écran, la page, `schema.ts` (un commentaire), sa suite | `test-bloc-de-la-ligne` 4 sur 4 ; `npx tsc --noEmit` à 0 |
| l'écran : un seul balisage de rangée (`rangee()`) pour les deux blocs, cases et croix partout | `grep -n 'Prix unitaire ${nature}' TravauxSupplementairesClient.tsx` : 1, une seule case de prix pour les deux blocs ; le montant reste un texte, il se calcule (`:895`) | `git grep -l "travaux-supplementaires\|ajouter-travaux-supplementaires" -- 'scripts/*-e2e.ts'` : 13 suites navigateur, la neuve comprise | les 12, vertes (dans les 22 ci-dessous) ; `test-corriger-la-facture-e2e` rouge sur le code de `main` (1 sur 6), vert sur le lot (6 sur 6) |
| la croix extraite du devis (`CroixDeLaLigne`) | `git grep -n 'aria-label={`Retirer' -- src` : 16 autres boutons « Retirer ». Deux retirent une ligne d'une autre pièce, lus : le brouillon de la dictée (`BrouillonSection.tsx:723`, un × dessiné de 32 px) et le contrat d'entretien (`ContratClient.tsx:373`, un « − » doré) ; d'autres écrans, d'autres dessins, gardés hors de ce lot. Les quatorze autres retirent autre chose qu'une ligne (un mot, une fiche, une absence, un règlement, leur libellé le dit), et `LigneRetirable` est le glissement, un autre geste | `git grep -l "CroixDeLaLigne" -- src` : les deux écrans ; la fiche d'aide « Retirer une ligne du devis » | les 9 suites du devis et `test-retirer-sans-casser-le-lien-e2e`, vertes ; `test-mode-emploi` **rouge sur ce lot** (la fiche cherchait la croix dans l'écran du devis), corrigé, puis vert 39 sur 39 |
| l'option `prixToujours` retirée de `detail-de-ligne.ts` | `git grep -n "prixToujours" -- src scripts` : 0 | `git grep -l "detail-de-ligne" -- src scripts` | `test-detail-de-ligne` vert |
| la liste des lignes visibles mémorisée (le compilateur React renonçait à l'écran) | `npx eslint` sur les fichiers touchés : 3 erreurs `preserve-manual-memoization` nées du lot, 0 après | `git grep -l "TravauxSupplementairesClient" -- src` : la page seule (les deux fiches d'aide le citent en commentaire) | `npx eslint` sur les fichiers touchés à 0 ; les 13 suites navigateur de l'écran rejouées après la correction |
| deux fiches d'aide : le forfait (la phrase « celles du devis accepté restent comme elles sont » était devenue fausse), et la fiche neuve « Retirer une ligne de la facture, ou changer son prix » | `git grep -n -i "restent comme elles sont\|intouchable" -- src/lib/fiches-mode-emploi` : 0 | `git grep -ln "lib/mode-emploi\"" -- src \| grep -v fiches-mode-emploi` : l'outil de l'assistant (`rechercher-mode-emploi.ts`) | `test-mode-emploi` 39 sur 39, deux questions neuves comprises |
| l'envoi refuse des règlements reçus plus grands que le total (`refusDesReglementsAuDelaDuTotal`, appelée dans `emettreDansLaBase`) | `git show origin/main:src/lib/facture-x.ts \| grep -n "dépassent"` : la facture électronique portait seule ce refus (`:197`), pour elle ; elle appelle désormais la même règle (`facture-x.ts:197`). `git grep -n "netAPayer(" -- src` : l'écran et le papier ramènent l'écart à 0 ; ils ne décident pas de l'envoi | les 3 envois de l'inventaire : l'écran et l'Urssaf rendent la phrase (`FactureReglementsAuDelaDuTotalError` dans leurs deux `catch`, `actions.ts`) ; le passage d'entretien (`contrats-entretien.ts:570`) rend sa phrase d'échec, « Envoyez-la depuis Terminés », où l'écran de la facture rend la phrase exacte | `test-travaux-supplementaires-db` **rouge** (16 sur 17 : « Missing expected rejection ») puis vert 17 sur 17 ; `test-corriger-la-facture-e2e` **rouge** sans la classe dans le `catch` (6 sur 7 : l'écran disait « La facture n'a pas pu être envoyée. ») puis vert 7 sur 7 ; les 54 suites base de l'inventaire ; les 25 suites navigateur des écrans de la facture |
| le refus de la facture électronique passe par la même règle | `git grep -n "règlements reçus.*dépassent" -- src` : la phrase n'est écrite qu'une fois, dans la règle (`acomptes-facture.ts:188`) ; l'autre ligne est le commentaire de la classe d'erreur (`factures.ts:2033`) | `facture-x.ts`, `test-facture-x` | `test-facture-x` 18 sur 18 (son cas `:180` attend « dépassent ») ; `test-facture-x-emission-db` |
| des commentaires devenus faux (la page qui « n'écrit que sur les suppléments », le renvoi de `detailDeLaLigne`, `ligneDuDevis` « comme le papier »), deux fiches d'aide (le tiroir, « Reprendre ce devis », le forfait) | `git grep -n -i "seules lignes marquées\|la même règle que sur les travaux en plus" -- src` : 0 | `git grep -ln "lib/mode-emploi\"" -- src \| grep -v fiches-mode-emploi` : l'outil de l'assistant (`rechercher-mode-emploi.ts`) ; les commentaires ne s'exécutent pas | `test-mode-emploi` 39 sur 39, `test-aucun-tiret`, `npx tsc --noEmit` |
| `TODO.md` (la règle « en lecture seule » révisée, deux décisions ouvertes) et `ARCHITECTURE.md` §726 | `node scripts/verifier-memoire.mjs` | `git grep -l "TODO.md" -- scripts/verifier-memoire.mjs scripts/test-todo-sans-titre-menteur.ts` : 2 contrôles, et les sessions suivantes | `verifier-memoire` vert, `test-todo-sans-titre-menteur` vert |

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
| l'aide de l'appli | `src/lib/fiches-mode-emploi/facture.ts`, `devis.ts` | la phrase « celles du devis accepté restent comme elles sont » ; la preuve de la croix, déplacée vers `CroixDeLaLigne` ; « « Annuler » reste en bas de l'écran » et « « Reprendre ce devis » remet les lignes », deux promesses que l'écran ne tient pas (la revue, trouvailles 2 et 5) |
| un acompte reçu plus grand que le total corrigé arrête l'envoi, avec la phrase qui dit quoi corriger | `src/lib/acomptes-facture.ts` (`refusDesReglementsAuDelaDuTotal`), appelée par `emettreDansLaBase` et par `facture-x.ts` | le refus que la facture électronique portait seule (`du.isNegative()`, « Les règlements reçus dépassent le total de la facture. ») : une règle pour les deux |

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
- **Le retrait d'une ligne n'est pas refusé quand l'acompte reçu dépasse le
  nouveau total.** Il corrige d'abord ce qui n'a pas été fait ; c'est l'envoi
  qui s'arrête, et la phrase lui dit de corriger un règlement ou une ligne.
- **Le passage d'entretien garde sa phrase** (« Envoyez-la depuis Terminés »,
  `contrats-entretien.ts:561`) : l'écran de la facture, où il l'envoie, rend
  la phrase exacte (`test-corriger-la-facture-e2e`, cas 7).
- **Le commentaire de colonne de la migration 0086** cite encore
  `lignes-corrigeables.ts` (`drizzle/0086_facture_sans_devis.sql:38`). Une
  migration passée ne se réécrit pas, et une migration neuve pour un
  commentaire ajouterait un numéro et un risque pour rien : il reste, comme un
  texte d'histoire.
- **La pile des retirés reste sous les lignes**, comme sur le devis. Mesuré sur
  un iPhone 13, « Annuler » sort de l'écran sur les deux (§5).
- **« dont main d'œuvre » ne fait que tenir sous le total.** Le suivre ligne à
  ligne demande le drapeau de la main d'œuvre sur `lignes_facture`, une
  migration : sa décision (§5).

## 4. Les chiffres

| | Résultat |
|---|---|
| suites base qui emploient un fichier touché | 64 sur 64, une à une, contre PostgreSQL et Redis montés |
| suites base qui envoient une facture ou lisent ses règlements (après la règle du trop-reçu) | 54 sur 54, une à une, contre PostgreSQL et Redis montés (la commande est dans les inventaires) |
| suites navigateur des écrans touchés | 22 sur 22 (12 de l'écran des lignes de la facture, 10 du devis) ; puis, sur le code final, les 25 des écrans de la facture : 25 sur 25 |
| la suite neuve | `test-corriger-la-facture-e2e` : 1 sur 6 sur le code de `main`, 6 sur 6 sur le lot ; son cas 7 (l'acompte) rouge sans la phrase, puis 7 sur 7 |
| `test-travaux-supplementaires-db` | 13 sur 16 sur le code de `main` ; 16 sur 16 ; le cas de l'acompte rouge (16 sur 17), puis 17 sur 17 |
| la batterie entière | **pas jouée** : niveau 3, elle attend son « oui » |

## La revue indépendante

Le skill `revue-des-oublis`, un second agent qui n'a vu ni la conversation ni
ses conclusions : sa demande, le diff et les inventaires. Chaque trouvaille a
été relue dans le code avant d'être corrigée ou écartée.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| le même défaut ailleurs : `git grep -n "supplement, true\|supplement === true\|supplement !== true" -- src`, `git grep -n "update(lignesFacture)\|delete(lignesFacture)\|insert(lignesFacture)" -- src`, `git grep -n "montantMainDoeuvreValide(\|mainDoeuvreTenueSousLeTotal(" -- src` | aucune garde des lignes du devis restée à l'écriture ; les trouvailles 1 et 6 | relu : `git grep -n "supplement, true" -- src/server` rend 0 ; les trouvailles, une par ligne plus bas |
| les appelants et les écrans : `npm run niveau`, `git grep -n "majLigneDeFactureAction\|retirerLignesDeFactureAction\|lierEnForfaitFactureAction\|delierLeForfaitFactureAction" -- src`, `useRetraits.ts`, `ReglementsRecus.tsx:105-140`, `FactureClient.tsx:945-1060` | tous les appelants passent un identifiant ; les trouvailles 1, 2, 3 | relu : `retirerLignesDeFactureAction(factureId, ligneId: string)` (`actions.ts`) ; les trouvailles plus bas |
| les listes : les 11 commandes des inventaires rejouées (`git diff --name-only origin/main...HEAD`, `git grep -l … -- 'scripts/*-e2e.ts'`, `grep -n "tenirLaMainDoeuvre(" …`) | 8 nombres retrouvés ; les trouvailles 8, 11, 12, 13 | les commandes rejouées par la session après la règle du trop-reçu, et les nombres des inventaires en sortent : `git diff --name-only origin/main...HEAD` rend 29, les suites de l'écran des lignes 13, `tenirLaMainDoeuvre(` 4 lignes |
| les écrans touchés regardés : `/chantiers/[id]/facture/travaux-supplementaires` et `/chantiers/[id]/devis-complet`, comparés à la ligne « écrans regardés » | les deux le sont ; la trouvaille 5 | `npm run voir` sur les deux, puis la mesure au téléphone (trouvaille 5) |
| la mémoire du dépôt : `node scripts/verifier-memoire.mjs`, `git grep -n "seulesLesLignesCorrigeables\|ligneSeCorrige\|prixToujours\|lignes-corrigeables"` sur tout le dépôt, `ARCHITECTURE.md` §326 et §726 | les trouvailles 7, 8, 9, 10 | `node scripts/verifier-memoire.mjs` vert après les corrections |
| les règles de `CLAUDE.md` : le doublon (`git grep -n "lignesParBloc\|recoitLaRemise\|ligneDuDevis(" -- src`), la rustine, le code mort, les couches (`bloc-de-la-ligne.ts`, `CroixDeLaLigne.tsx`), les tirets des textes neufs | la trouvaille 4 | `npx tsx scripts/test-pas-de-doublon.ts`, `test-pas-de-pansement`, `test-pas-de-code-mort`, `test-couches`, `test-aucun-tiret` : verts |
| ce que sa demande voulait : retirer (la croix, `factures.ts:1450`), changer le prix (`Prix unitaire ${nature}`), le total qui suit (`factures.ts:2591`) | tenu, sauf pour l'acompte déjà reçu et la porte d'entrée : les trouvailles 1, 2, 3 | le geste joué au navigateur : `test-corriger-la-facture-e2e`, 7 sur 7, dans les 25 suites jouées par `npm run test:e2e -- --seulement "<les 25 motifs>"` (retirer une ligne du devis, changer son prix, le total relu en base) ; les trouvailles plus bas |
| **1.** un acompte reçu face au total corrigé : `sed -n 160,170p src/lib/acomptes-facture.ts` (`netAPayer` ramène l'écart à 0), `sed -n 226,240p` (le refus n'a lieu qu'à la saisie) | un vrai trou, né de ce lot : la pièce partait avec un acompte plus grand qu'elle et « Net à payer 0,00 € » | **corrigé à la racine** : une règle à l'envoi (`acomptes-facture.ts:181`, appelée `factures.ts:2646`), la même que la facture électronique (`facture-x.ts:197`, son refus d'avant supprimé). Rouge puis vert en base (`npx tsx scripts/test-travaux-supplementaires-db.ts` : 16 sur 17, puis 17 sur 17) et au navigateur (`test-corriger-la-facture-e2e` : 6 sur 7, puis 7 sur 7) |
| **2.** la fiche « Reprendre ce devis » : `grep -n "reprise.aJour" FactureClient.tsx`, `sed -n 45,59p src/lib/facture-face-au-devis.ts` | la fiche promettait de remettre les lignes, mais le bouton ne se montre que si un devis plus récent est parti (`FactureClient.tsx:945`, `facture-face-au-devis.ts:53`) | **corrigé** : la fiche (`fiches-mode-emploi/facture.ts`) et `ARCHITECTURE.md` §726 disent que seul « Annuler », dans les six secondes, remet une ligne. `npx tsx scripts/test-mode-emploi.ts` 39 sur 39 |
| **3.** la porte d'entrée : `sed -n 1045,1060p FactureClient.tsx` | le bouton dit toujours « Travaux en plus » (`FactureClient.tsx:1054`) | **à lui** : relu à `FactureClient.tsx:1054` ; un libellé se décide avec lui (`CLAUDE.md` §3 bis), sa question est en §5 |
| **4.** une seconde règle du bloc ? `git grep -n "lignesParBloc\|recoitLaRemise\|ligneDuDevis(" -- src` | `ligneDuDevis` répondrait à la question de `lignesParBloc` | **écarté comme doublon**, avec ce qui a été lu : `git show origin/main:src/lib/lignes-corrigeables.ts` rend `return factureNeeSansDevis(facture) \|\| ligne.supplement === true`, dont `ligneDuDevis` (`bloc-de-la-ligne.ts:64`) est la négation exacte : le lot a renommé la règle sans en ajouter. `recoitLaRemise` (`reduction-devis.ts:125`) répond à une autre question (la remise vaut aussi sans devis). **Le commentaire faux corrigé** (`TravauxSupplementairesClient.tsx:340`) |
| **5.** la place d'« Annuler » : `grep -n "<TiroirDesRetires" TravauxSupplementairesClient.tsx`, `grep -n "\.atlas-tiroir" -A20 src/app/globals.css` | « Annuler » s'ouvre sous toute la carte des catégories, et la fiche disait « en bas de l'écran » | **mesuré au navigateur** sur un iPhone 13 (664 px visibles), version bâtie : « Annuler » à 1 191 px (aucun travail en plus) et 1 905 px (trois) sur la facture, à 1 305 px sur le devis complet de `main`. La pile suit les lignes (`globals.css:747-771`) et une ligne mesure environ 350 px : la remonter sous la carte du devis ne suffirait pas. **La fiche corrigée** (« sous les lignes ») ; le geste est le même sur dix-sept écrans (`grep -rln "TiroirDesRetires" src/app src/components`) : une planche d'abord, à lui (§5) |
| **6.** `sed -n 17,36p travaux-supplementaires/page.tsx`, `sed -n 336,343p facture/actions.ts` | deux commentaires disaient que l'écran n'écrit que sur les suppléments | **corrigés** ; `git grep -n -i "seules lignes marquées" -- src` rend 0 |
| **7.** `git grep -n "detailDeLaLigne" -- src` | `FactureClient.tsx:977` renvoyait aux travaux en plus, qui ne l'emploient plus | **corrigé** ; `git grep -n "la même règle que sur les travaux en plus" -- src` rend 0 |
| **8.** `git grep -n "lignes-corrigeables" -- drizzle` | `drizzle/0086_facture_sans_devis.sql:38` cite le fichier renommé, et l'inventaire ne lisait pas `drizzle/` | **la commande élargie** (`-- src scripts drizzle`, 3) ; le commentaire de colonne **laissé** : une migration passée ne se réécrit pas (§3) |
| **9.** `sed -n 12968,12981p TODO.md` | « les lignes d'origine, en lecture seule » encore donné pour acquis | **corrigé** : la note de révision du 17 décembre sous la ligne ; `npx tsx scripts/test-todo-sans-titre-menteur.ts` vert |
| **10.** `grep -n "enChoix: false" TravauxSupplementairesClient.tsx` | la mémoire et la fiche décrivaient un forfait de deux lignes du devis, qu'aucun écran n'offre | **corrigé** : relu à `TravauxSupplementairesClient.tsx:940` ; `ARCHITECTURE.md` §726 et la fiche disent que le dépôt l'accepte et que l'écran ne propose que les travaux en plus |
| **11.** `git diff --name-only origin/main...HEAD \| wc -l` | 27 écrits, 26 rendus | **corrigé** : `git diff --name-only origin/main...HEAD`, rejouée après la règle du trop-reçu, rend 29 |
| **12.** `git grep -l "travaux-supplementaires\|ajouter-travaux-supplementaires" -- 'scripts/*-e2e.ts' \| wc -l` | 12 écrits, 13 rendus | **corrigé** : `git grep -l "travaux-supplementaires\|ajouter-travaux-supplementaires" -- 'scripts/*-e2e.ts'` rend 13, la suite neuve comprise |
| **13.** `grep -n "tenirLaMainDoeuvre(" TravauxSupplementairesClient.tsx` | 3 écrits, 4 lignes rendues | **corrigé** : la définition (`:307`) et trois appels (`:331`, `:539`, `:646`) |
| ce qu'elle n'a pas pu vérifier : ce que voit le téléphone (« Annuler » hors de l'écran) | rien : elle n'a pas pu ouvrir l'écran | **joué par la session** au navigateur, sur la version bâtie : voir la trouvaille 5 |
| ce qu'elle n'a pas pu vérifier : un envoi pendant que la pile est ouverte | rien : il faut le jouer au navigateur | **lu, pas joué** : la pile écrit au démontage de l'écran (`useRetraits.ts:217-222`), et Next.js joue les actions serveur une à une (`app-call-server.js` réexporte `sequential-call-server`, `app-router-instance.js:166-172`, `next.config.ts:93` sans `concurrentRouterQueue`) : le retrait part avant l'envoi pressé ensuite. Le refus du trop-reçu relit de toute façon les lignes en base à l'envoi (`factures.ts:2646`) |
| ce qu'elle n'a pas pu vérifier : les autres lecteurs de `factures.total_ttc`, réécrit seulement à l'envoi | rien : elle ne les a pas lus jusqu'au bout | **lus jusqu'au bout** : `fiche-client.ts:345` et `:694`, `rappels.ts:264` filtrent `emise` ; Terminés (`termines-par-mois.ts:123-147`) ne prend le total de la facture que si elle est émise, sinon celui du devis (`factures.ts:2876`) ; `mon-annee.ts:135` passe par la même règle. Aucun écran ne montre le total gardé d'un brouillon |
| ce qu'elle n'a pas pu vérifier : les suites, `tsc` et ESLint | rien : la consigne de la revue les lui interdit | **joués par la session** : §4 ; `npx tsc --noEmit` à 0, `npx eslint` à 0 sur les fichiers touchés |

## La mesure

| | |
|---|---|
| trouvé par la revue : 13 | une corrigée dans le code (1), onze dans les commentaires, l'aide, la mémoire et les inventaires, une laissée à sa décision (3) |
| trouvé par le patron après livraison : 0 | à remplir par la session qui corrigera un oubli qu'il signale sur ce lot |

## 5. Ce qui reste ouvert

| | Qui tranche |
|---|---|
| **Le libellé du bouton « Travaux en plus »** sur l'écran de la facture : il y mène aussi pour retirer une ligne ou changer un prix. Un autre mot ? | lui |
| **« Annuler » hors de l'écran sur le téléphone**, après une croix, sur la facture comme sur le devis (déjà avant ce lot). La pile est la même sur dix-sept écrans : une planche d'abord | lui |
| **Une facture en brouillon payée au-delà de son total corrigé** affiche « Net à payer 0,00 € » et « Facture acquittée » jusqu'à l'envoi, que le serveur refuse désormais. Le dire sur l'écran est un changement d'affichage | lui |
| **« dont main d'œuvre » ne suit pas exactement une ligne de main d'œuvre retirée** : il reste sous le total. La racine demande une migration (le drapeau de la main d'œuvre sur `lignes_facture`) | lui |
| **Le prix négatif** reste accepté ; le retrait le rend inutile pour enlever ce qui n'a pas été fait | lui |
| **La batterie entière** (niveau 3, l'argent) | son « oui » |
