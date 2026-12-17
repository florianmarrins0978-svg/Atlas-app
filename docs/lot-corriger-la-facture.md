# Avant l'envoi, toute ligne de la facture se retire et son prix se change

**Le 17 décembre 2026.** Chaque affirmation porte le fichier qui la fonde ou
la commande jouée.

**État : codé, suites du lot vertes contre une base montée (base et
navigateur), la batterie entière verte sur son « oui » (§4), sur `main`.** Niveau 3 (l'argent,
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

Puis ses réponses aux questions de ce document, le même soir :

> « Change par modifier la facture
> 2 non
> 3 non
> 4 oui
> Et oui pour la batterie »

Le bouton dit donc « Modifier la facture » ; « Annuler » reste sous les lignes
et le brouillon trop payé garde son affichage ; le prix négatif se refuse ; la
batterie entière est jouée.

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot | `git diff --name-only origin/main...HEAD` | 38 sur le commit de ses réponses (29 avant elles), dont les deux anciens chemins (`lignes-corrigeables.ts` et sa suite) : git n'y voit pas un renommage, le contenu ayant trop changé |
| écrans atteints | `npm run niveau` | 87 (les écrans à adresse variable, comme la facture d'un chantier, n'y sont pas nommés). Ils ne sont pas regardés un à un : ce qui les tient est la batterie entière (§4). Les quatre que le lot change sont regardés (ligne « écrans regardés ») ; les dix-sept du tiroir partagent `useRetraits`, et ses 23 suites navigateur sont jouées (§4) |
| ce qui interdisait de corriger une ligne du devis, sur `main` | `git grep -n "seulesLesLignesCorrigeables(\|ligneSeCorrige(" origin/main -- src \| grep -v "function "` | 7 : quatre `WHERE` du dépôt (`majLigneDeFacture`, `retirerLignesDeFacture`, `lierEnForfaitSurLaFacture`, `delierLeForfaitDeLaFacture`), trois emplois dans l'écran |
| noms supprimés encore cités | `git grep -n "seulesLesLignesCorrigeables\|ligneSeCorrige\|prixToujours\|lignes-corrigeables" -- src scripts drizzle` | 3 : deux commentaires qui racontent le changement (`bloc-de-la-ligne.ts:6`, `factures.ts:1136`), et le commentaire de colonne d'une migration déjà passée (`drizzle/0086_facture_sans_devis.sql:38`), laissé tel quel (§3) |
| qui appelle les quatre fonctions du dépôt, dans `src/` | `git grep -l "majLigneDeFacture\|retirerLignesDeFacture\|lierEnForfaitSurLaFacture\|delierLeForfaitDeLaFacture" -- src` | 3 : le dépôt, `facture/actions.ts`, l'écran |
| suites base qui appellent ces fonctions | la même commande, `-- scripts` | 15 |
| suites sans navigateur qui lisent ou importent un fichier touché | `git grep -l "TravauxSupplementairesClient\|DevisCompletClient\|travaux-supplementaires/page\|facture/actions\|repositories/factures\|detail-de-ligne\|bloc-de-la-ligne\|lignes-corrigeables\|fiches-mode-emploi\|CroixDeLaLigne" -- 'scripts/test-*.ts' \| grep -v -- "-e2e.ts"` | 64 |
| suites navigateur qui ouvrent l'écran des lignes de la facture | `git grep -l "travaux-supplementaires\|ajouter-travaux-supplementaires" -- 'scripts/*-e2e.ts'` | 13, la suite neuve comprise |
| suites navigateur des écrans de la facture (lignes, envoi, règlements) | `grep -l "/facture\b\|envoyer-la-facture\|reglement-recu\|travaux-supplementaires" scripts/*-e2e.ts \| grep -v "scripts/_"` | 25 |
| qui envoie une facture, dans `src/` | `git grep -n "emettreFacture(" -- src \| grep -v "function emettreFacture"` | 3 : l'envoi (`actions.ts:150`), l'Urssaf (`actions.ts:192`), le passage d'entretien (`contrats-entretien.ts:570`) |
| qui compare les règlements reçus au total à l'envoi | `git grep -n "refusDesReglementsAuDelaDuTotal(" -- src` | 3 : la règle (`acomptes-facture.ts:181`), l'envoi (`factures.ts:2667`), la facture électronique (`facture-x.ts:197`) |
| suites base qui envoient une facture ou lisent ses règlements | `git grep -l "lib/acomptes-facture\|lib/facture-x\"\|emettreFacture(\|envoyerALUrssaf\|emettreFactureAction" -- 'scripts/test-*.ts' \| grep -v -- "-e2e.ts"` | 54 |
| suites navigateur du devis qui touchent la croix ou « Retirer » | `comm -12 <(git grep -l "devis-complet" -- 'scripts/*-e2e.ts' \| sort) <(git grep -lE "croix-ligne\|\"Retirer\|'Retirer\|/Retirer" -- 'scripts/*-e2e.ts' \| sort)` | 9, plus `test-retirer-sans-casser-le-lien-e2e` (qui ouvre le devis complet et retire) |
| fiches d'aide qui citent la croix | `git grep -n "croix-ligne\|<CroixDeLaLigne" -- src/lib/fiches-mode-emploi` | 4 |
| gestes de l'écran qui changent le total et rendent « dont main d'œuvre » | `grep -n "tenirLaMainDoeuvre(" TravauxSupplementairesClient.tsx` | 4 lignes : la définition (`:307`) et trois appels, la croix (`:331`), une case qui quitte (`:539`), la catégorie retirée (`:666`) |
| « Travaux en plus » encore écrit dans `src/` après le changement | `git grep -n "Travaux en plus" -- src` | 3, trois commentaires qui racontent l'histoire de l'écran (`FactureClient.tsx:1053`, `actions.ts:598`, `TravauxSupplementairesClient.tsx:85`) |
| ce qui lit le nombre d'une ligne par la règle du devis | `git grep -n "lireLeNombreDeLigne(\|nombreDeLigneLu(" -- src \| grep -v "export function"` | 4 : les lignes du devis (`lignes-prix.ts:44`, `:940`), celles de la facture (`factures.ts:1402`, par `lireLeNombreDeLigne`, qui dit pourquoi elle refuse), et `nombreDeLigneLu` qui la reprend (`montant-ecrivable.ts:126`) |
| qui écrit le prix ou la quantité tapés d'une ligne de facture | `git grep -n "majLigneDeFactureAction(" -- src \| grep -v "export async"` | 2 appels, tous deux sur l'écran des lignes (`TravauxSupplementairesClient.tsx:538`, `:642`) ; les autres écritures recopient le devis ou recalculent la main d'œuvre au serveur (`git grep -n "insert(lignesFacture)" -- src`) |
| qui lit ce que la base garde après un refus d'une ligne corrigée | `git grep -n "r.enBase" -- src` | 3 lignes : l'action qui le rend (`actions.ts:470`), et une seule lecture, l'écran des lignes (`TravauxSupplementairesClient.tsx:546`, `:547`) ; le second appel (`:642`, le taux) n'envoie pas de chiffre de ligne |
| écrans qui envoient une ligne en la quittant (`persisterLigne`) | `git grep -n "persisterLigne(l\|void persisterLigne" -- src \| cut -d: -f1 \| sort \| uniq -c` | 3 : la facture (4), le devis (5), le brouillon de la dictée (1, `BrouillonSection.tsx:177`, une extraction sans total, lue) |
| écrans qui retirent par le tiroir « Annuler » (`useRetraits`, touché par ce lot) | `git grep -l "useRetraits(" -- src \| grep -v useRetraits.ts \| wc -l` | 17 |
| suites navigateur qui jouent ce tiroir | `git grep -ln "Annuler le retrait\|tiroir-des-retires\|atlas-tiroir\|croix-ligne" -- 'scripts/*-e2e.ts'` et `git grep -l "useRetraits" -- scripts` | 20 et 7, soit 23 suites distinctes (la liste jouée est dans §4) |
| outils de planche qui cliquaient sur le mot « Travaux en plus » | `git grep -n 'getByText("Travaux en plus")' -- appli/scripts` | 0 après le lot (2 avant : `devis-prix-encadre/figer.mjs`, `facture-lier-en-forfait/figer.mjs`) |
| écrans regardés | `npm run voir -- /chantiers/<id>/facture/travaux-supplementaires --large` (une facture en brouillon née d'un devis, quatre lignes du devis : chacune a sa case de prix et sa croix, le total suit) et `npm run voir -- /chantiers/<id>/devis-complet --large` (la croix à la même place, sur une ligne ouverte vide : les deux lignes posées à la main en base pour l'essai n'étaient plus là à l'ouverture, un état fabriqué ne vaut pas un geste, et les 10 suites du devis jouent la croix par son geste), sur la version bâtie servie avec le profil des suites ; puis, sur le code final, `npm run voir -- /chantiers/<id>/facture --large` (le bouton dit « Modifier la facture », son « + » gardé), `npm run voir -- /chantiers/<id>/facture/travaux-supplementaires` sur une facture née d'un devis (titre « Facture », bloc « Le devis 2026-000002 », une croix et une case de prix par ligne) et sur une facture sans devis (titre « Facture », deux lignes, chacune sa croix, rien ne déborde sous la marge de 42 px) | 5 |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué |
|---|---|---|---|
| la garde des lignes retirée des quatre `WHERE` du dépôt (`src/server/repositories/factures.ts`) | `git grep -n "supplement, true" -- src/server` : 0 ; la seule garde qui reste est `factureEncoreEnBrouillon` et le trigger de 0018 | `git grep -l "majLigneDeFacture\|retirerLignesDeFacture\|lierEnForfaitSurLaFacture\|delierLeForfaitDeLaFacture" -- src scripts` : 3 fichiers de `src/`, 15 suites | `test-travaux-supplementaires-db` rouge (13 sur 16) puis vert (16 sur 16) ; `test-lier-en-forfait-facture-db` rouge (2 échecs) puis vert ; `test-facture-sans-devis-db` 21 sur 21 ; les 15 suites, une à une |
| une facture émise ne bouge toujours pas | `git grep -n "trg_lignes_facture_immuable" -- drizzle` | `git grep -l "majLigneDeFacture\|retirerLignesDeFacture\|lierEnForfaitSurLaFacture\|delierLeForfaitDeLaFacture" -- src scripts` : les mêmes 3 fichiers de `src/` et 15 suites | `test-travaux-supplementaires-db`, « UNE FACTURE PARTIE NE SE RETOUCHE PLUS » ; `test-facture-sans-devis-db`, la ligne d'une facture émise |
| une ligne d'une autre facture ne se touche pas depuis celle-ci (le `WHERE` porte la facture ET la ligne) | les quatre fonctions, lues : `factures.ts:1354`, `:1460`, `:1501`, `:1564` | `git grep -l "majLigneDeFacture\|retirerLignesDeFacture\|lierEnForfaitSurLaFacture\|delierLeForfaitDeLaFacture" -- src scripts` : les mêmes 3 fichiers de `src/` et 15 suites | `test-travaux-supplementaires-db`, « une ligne d'une AUTRE facture ne se touche pas depuis celle-ci » |
| « dont main d'œuvre » tenu sous le total (`mainDoeuvreTenueSousLeTotal`) | `git grep -n "montantMainDoeuvreValide(" -- src/server` : 2, la saisie (`factures.ts:1734`) et la borne neuve (`factures.ts:1764`) ; le papier (`facture-pdf.ts:175`) et l'écran de la facture lisent le montant gardé sans le borner : la borne posée à l'écriture les sert tous | `git grep -ln "mainDoeuvreHt" -- src` : 10 fichiers | `test-travaux-supplementaires-db`, « DONT MAIN D'ŒUVRE RESTE UNE PART DU TOTAL » (900, puis 300, puis 200, puis 200) ; `test-corriger-la-facture-e2e`, case 5 (400 à l'écran et en base) ; `test-papier-facture-db`, `test-facture-x-emission-db` |
| un forfait garde la provenance de ses lignes | `grep -n "supplement" src/server/pdf/document-commun.ts` : le papier sépare les blocs par `supplement` | `lierEnForfaitFactureAction`, l'écran | `test-lier-en-forfait-facture-db` (le mélange refusé, deux lignes du devis liées puis déliées) ; `test-lier-en-forfait-facture-e2e` |
| `lignes-corrigeables.ts` devient `bloc-de-la-ligne.ts`, `ligneSeCorrige` part | `git grep -n "seulesLesLignesCorrigeables\|ligneSeCorrige\|prixToujours\|lignes-corrigeables" -- src scripts drizzle` : 3, deux commentaires et la migration 0086 (voir l'inventaire) | `git grep -l "bloc-de-la-ligne" -- src scripts` : le dépôt, l'écran, la page, `schema.ts` (un commentaire), sa suite | `test-bloc-de-la-ligne` 4 sur 4 ; `npx tsc --noEmit` à 0 |
| l'écran : un seul balisage de rangée (`rangee()`) pour les deux blocs, cases et croix partout | `grep -n 'Prix unitaire ${nature}' TravauxSupplementairesClient.tsx` : 1, une seule case de prix pour les deux blocs ; le montant reste un texte, il se calcule (`:917`) | `git grep -l "travaux-supplementaires\|ajouter-travaux-supplementaires" -- 'scripts/*-e2e.ts'` : 13 suites navigateur, la neuve comprise | les 12, vertes (dans les 22 ci-dessous) ; `test-corriger-la-facture-e2e` rouge sur le code de `main` (1 sur 6), vert sur le lot (6 sur 6) |
| la croix extraite du devis (`CroixDeLaLigne`) | `git grep -n 'aria-label={`Retirer' -- src` : 16 autres boutons « Retirer ». Deux retirent une ligne d'une autre pièce, lus : le brouillon de la dictée (`BrouillonSection.tsx:723`, un × dessiné de 32 px) et le contrat d'entretien (`ContratClient.tsx:373`, un « − » doré) ; d'autres écrans, d'autres dessins, gardés hors de ce lot. Les quatorze autres retirent autre chose qu'une ligne (un mot, une fiche, une absence, un règlement, leur libellé le dit), et `LigneRetirable` est le glissement, un autre geste | `git grep -l "CroixDeLaLigne" -- src` : les deux écrans ; la fiche d'aide « Retirer une ligne du devis » | les 9 suites du devis et `test-retirer-sans-casser-le-lien-e2e`, vertes ; `test-mode-emploi` **rouge sur ce lot** (la fiche cherchait la croix dans l'écran du devis), corrigé, puis vert 39 sur 39 |
| l'option `prixToujours` retirée de `detail-de-ligne.ts` | `git grep -n "prixToujours" -- src scripts` : 0 | `git grep -l "detail-de-ligne" -- src scripts` | `test-detail-de-ligne` vert |
| la liste des lignes visibles mémorisée (le compilateur React renonçait à l'écran) | `npx eslint` sur les fichiers touchés : 3 erreurs `preserve-manual-memoization` nées du lot, 0 après | `git grep -l "TravauxSupplementairesClient" -- src` : la page seule (les deux fiches d'aide le citent en commentaire) | `npx eslint` sur les fichiers touchés à 0 ; les 13 suites navigateur de l'écran rejouées après la correction |
| deux fiches d'aide : le forfait (la phrase « celles du devis accepté restent comme elles sont » était devenue fausse), et la fiche neuve « Retirer une ligne de la facture, ou changer son prix » | `git grep -n -i "restent comme elles sont\|intouchable" -- src/lib/fiches-mode-emploi` : 0 | `git grep -ln "lib/mode-emploi\"" -- src \| grep -v fiches-mode-emploi` : l'outil de l'assistant (`rechercher-mode-emploi.ts`) | `test-mode-emploi` 39 sur 39, deux questions neuves comprises |
| l'envoi refuse des règlements reçus plus grands que le total (`refusDesReglementsAuDelaDuTotal`, appelée dans `emettreDansLaBase`) | `git show origin/main:src/lib/facture-x.ts \| grep -n "dépassent"` : la facture électronique portait seule ce refus (`:197`), pour elle ; elle appelle désormais la même règle (`facture-x.ts:197`). `git grep -n "netAPayer(" -- src` : l'écran et le papier ramènent l'écart à 0 ; ils ne décident pas de l'envoi | les 3 envois de l'inventaire : l'écran et l'Urssaf rendent la phrase (`FactureReglementsAuDelaDuTotalError` dans leurs deux `catch`, `actions.ts`) ; le passage d'entretien (`contrats-entretien.ts:570`) rend sa phrase d'échec, « Envoyez-la depuis Terminés », où l'écran de la facture rend la phrase exacte | `test-travaux-supplementaires-db` **rouge** (16 sur 17 : « Missing expected rejection ») puis vert 17 sur 17 ; `test-corriger-la-facture-e2e` **rouge** sans la classe dans le `catch` (6 sur 7 : l'écran disait « La facture n'a pas pu être envoyée. ») puis vert 7 sur 7 ; les 54 suites base de l'inventaire ; les 25 suites navigateur des écrans de la facture |
| le refus de la facture électronique passe par la même règle | `git grep -n "règlements reçus.*dépassent" -- src` : la phrase n'est écrite qu'une fois, dans la règle (`acomptes-facture.ts:188`) ; l'autre ligne est le commentaire de la classe d'erreur (`factures.ts:2054`) | `facture-x.ts`, `test-facture-x` | `test-facture-x` 18 sur 18 (son cas `:180` attend « dépassent ») ; `test-facture-x-emission-db` |
| des commentaires devenus faux (la page qui « n'écrit que sur les suppléments », le renvoi de `detailDeLaLigne`, `ligneDuDevis` « comme le papier »), deux fiches d'aide (le tiroir, « Reprendre ce devis », le forfait) | `git grep -n -i "seules lignes marquées\|la même règle que sur les travaux en plus" -- src` : 0 | `git grep -ln "lib/mode-emploi\"" -- src \| grep -v fiches-mode-emploi` : l'outil de l'assistant (`rechercher-mode-emploi.ts`) ; les commentaires ne s'exécutent pas | `test-mode-emploi` 39 sur 39, `test-aucun-tiret`, `npx tsc --noEmit` |
| `TODO.md` (la règle « en lecture seule » révisée, deux décisions ouvertes) et `ARCHITECTURE.md` §726 | `node scripts/verifier-memoire.mjs` | `git grep -l "TODO.md" -- scripts/verifier-memoire.mjs scripts/test-todo-sans-titre-menteur.ts` : 2 contrôles, et les sessions suivantes | `verifier-memoire` vert, `test-todo-sans-titre-menteur` vert |
| le prix et la quantité d'une ligne de facture lus par `nombreDeLigneLu` (`majLigneDeFacture`), le négatif et le démesuré refusés avec leur phrase | `git grep -n "chiffreCanonique(" -- src/server` : `factures.ts` ne s'en sert plus (la ligne suivante a retiré l'emploi qui nommait le refus), `tarifs.ts:16` lit un tarif (un autre nombre, hors de ce lot) ; `git grep -n "nombreDeLigneLu(" -- src` : la même règle sur les deux pièces | `git grep -n "majLigneDeFactureAction(" -- src \| grep -v "export async"` : l'écran des lignes, 2 appels ; `git grep -ln "majLigneDeFacture\b" -- scripts` : 15 suites base | `test-travaux-supplementaires-db` **rouge** (17 sur 18 : « un prix négatif s'est écrit sur la facture ») puis vert 18 sur 18 ; `test-corriger-la-facture-e2e`, le refus lu à l'écran ; aucune suite n'écrivait un prix négatif sur une facture (`git grep -n -A4 "majLigneDeFacture(" -- scripts \| grep '"-[0-9]'` : seulement le cas neuf) |
| un refus rend ce que la base garde (`enBase` dans `majLigneDeFacture`, `ResultatLigneCorrigee` dans l'action), et l'écran remet la case envoyée sur ces chiffres (`persisterLigne`) ; le `montant` que l'action rendait au succès part | `git grep -n "void persisterLigne" -- src` : le devis envoie ses lignes sans lire de réponse, et `modifierLignePrix` refuse le négatif en levant (`lignes-prix.ts:45`) : le même défaut, par un autre chemin, **pas corrigé** (hors du lot, `TODO.md`) ; `grep -n "r\.montant" TravauxSupplementairesClient.tsx` : 0, l'écran ne lisait pas le montant rendu (le seul à appeler l'action), et `ResultatTravaux` perd le `montant?` que plus aucune action ne rend | `git grep -n "ResultatLigneTouchee\|ResultatLigneCorrigee" -- src` : la correction a son type, le retrait garde le sien ; `git grep -n "majLigneDeFactureAction(" -- src \| grep -v "export async"` : 2 appels, le taux (`:642`) ne lit que la phrase | `test-corriger-la-facture-e2e` **rouge** (« le total de l'écran compte le prix refusé », reçu « 600,00 € ») puis vert ; `test-travaux-supplementaires-db` 18 sur 18, chaque refus rend `{ quantite: "1.00", prixUnitaire: "1000.00" }` ; les 13 suites navigateur de l'écran (§4) ; `npx tsc --noEmit` à 0 |
| la règle des nombres d'une ligne dit pourquoi elle refuse (`lireLeNombreDeLigne`), et la facture n'en redéduit plus le cas par le signe (la revue) | `git grep -n "chiffreCanonique(" -- src/server` : `factures.ts` ne s'en sert plus (son import est retiré), `tarifs.ts:16` lit un tarif | `git grep -n "lireLeNombreDeLigne(\|nombreDeLigneLu(" -- src \| grep -v "export function"` : la facture, le devis par `nombreDeLigneLu` qui la reprend | `test-nombres-de-ligne-db` 8 sur 8, un cas neuf qui tient les trois raisons ; `test-montant-ecrivable`, `test-chiffre-saisi`, `test-case-du-prix` verts ; `test-travaux-supplementaires-db` 18 sur 18 ; `test-corriger-la-facture-e2e`, la phrase du négatif lue à l'écran |
| le tiroir « Annuler » garde masqué ce qu'il écrit, jusqu'à la réponse de SON écriture (`useRetraits`) : la ligne retirée reparaissait le temps de l'appel, et son montant avec | `git grep -l "useRetraits(" -- src \| grep -v useRetraits.ts` : 17 écrans, un seul crochet, corrigé là | les 17 écrans ; `git grep -ln "Annuler le retrait\|tiroir-des-retires\|atlas-tiroir\|croix-ligne" -- 'scripts/*-e2e.ts'` et `git grep -l "useRetraits" -- scripts` : 23 suites | `test-corriger-la-facture-e2e` **rouge** (« le total est revenu en arrière pendant l'écriture : 1 140,00 € puis 840,00 € puis 480,00 € », relevé dans le DOM) puis vert ; les 23 suites navigateur du tiroir (§4) |
| la croix sur chaque ligne de l'écran, travaux en plus, facture sans devis et ligne ouverte compris (avant le lot, seule la catégorie entière se retirait) | `git show "origin/main:src/app/chantiers/[id]/facture/travaux-supplementaires/TravauxSupplementairesClient.tsx" \| grep -n "retirerLignesDeFactureAction("` : un seul retrait, celui de la catégorie (`:603` sur `main`) | `git grep -l "croix-ligne" -- 'scripts/*-e2e.ts' \| xargs grep -l travaux-supplementaires` : la seule `test-corriger-la-facture-e2e` avant les cas neufs | `test-corriger-la-facture-e2e`, cas neuf (un travail en plus retiré par sa croix, le total et la base le perdent) ; `test-ligne-ouverte-facture-e2e`, deux cas neufs (la ligne d'une facture sans devis, la ligne ouverte jamais écrite) : 6 sur 6 ; `test-corriger-la-facture-e2e` dans les 23 suites du tiroir, vertes |
| la liste des réponses de l'assistant, engendrée des fiches (la revue) | `grep -c "Modifier la facture" docs/assistant-questions-reponses.md` : 0 avant, 16 après | `git grep -n "assistant-questions-reponses" -- scripts` : `engendrer-questions-reponses.ts` | `npx tsx scripts/engendrer-questions-reponses.ts` : 564 questions, et le diff ne porte que le nom du bouton et les deux questions neuves |
| le bouton « Modifier la facture » et le titre « Facture » | `git grep -n "Travaux en plus" -- src` : 3 commentaires d'histoire ; les fiches d'aide renommées (`facture.ts`, `devis.ts`) ; `git grep -n "Travaux en plus" -- appli/scripts` : 2 outils de planche, qui touchent désormais le titre de l'écran, l'en-tête et le surtitre de la planche du forfait (la revue), et la visite guidée (`visite-guidee/parcourir.mjs:226`), à refaire avec elle | `git grep -n "ajouter-travaux-supplementaires" -- src` : le bouton seul ; l'outil de l'assistant (`rechercher-mode-emploi.ts`) lit les fiches | `test-corriger-la-facture-e2e` **rouge** (« le bouton ne dit pas « Modifier la facture » », reçu « Travaux en plus ») puis vert ; `test-facture-sans-devis-e2e` (son titre « Facture » inchangé) ; `npx tsx scripts/test-mode-emploi.ts` 39 sur 39 ; la visite guidée **pas refaite** (`TODO.md`) |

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
| le prix et la quantité négatifs se refusent sur une ligne de facture, sa réponse du 17 décembre | `majLigneDeFacture` (`factures.ts`) lit par la règle du devis (`montant-ecrivable.ts`, `lireLeNombreDeLigne` depuis la revue, que `nombreDeLigneLu` reprend) | la lecture à part de la facture, qui acceptait le négatif et laissait le démesuré à PostgreSQL : une règle pour les deux pièces |
| un chiffre refusé ne reste pas dans le total de l'écran : le refus rend ce que la base garde, et la case envoyée y revient | `majLigneDeFacture` (`enBase`), `ResultatLigneCorrigee` (`actions.ts`), `persisterLigne` (l'écran) | le `montant` que l'action rendait à l'écran au succès, que rien ne lisait ; `ResultatLigneTouchee` perd son champ facultatif |
| la règle des nombres d'une ligne dit pourquoi elle refuse ; la facture dit ce cas avec ses mots | `lireLeNombreDeLigne` (`montant-ecrivable.ts`), que `nombreDeLigneLu` reprend | la seconde lecture du cas par le signe (`chiffreCanonique` dans `majLigneDeFacture`) et son import : la revue l'a vue |
| une ligne retirée reste masquée jusqu'à la réponse de son écriture | `useRetraits` (`src/components/atlas/useRetraits.ts`), pour les 17 écrans | rien : le défaut était un ordre (la pile vidée avant l'appel) ; la correction ajoute ce qui manquait, la liste de ce qui s'écrit |
| le bouton « Modifier la facture », l'écran « Facture » | `FactureClient.tsx`, `TravauxSupplementairesClient.tsx`, les fiches d'aide | le titre « Travaux en plus » et sa condition : l'écran s'appelle « Facture » avec ou sans devis |
| un acompte reçu plus grand que le total corrigé arrête l'envoi, avec la phrase qui dit quoi corriger | `src/lib/acomptes-facture.ts` (`refusDesReglementsAuDelaDuTotal`), appelée par `emettreDansLaBase` et par `facture-x.ts` | le refus que la facture électronique portait seule (`du.isNegative()`, « Les règlements reçus dépassent le total de la facture. ») : une règle pour les deux |

**Ce qui n'a pas changé, et protège toujours** : une facture émise refuse toute
écriture (`factureEncoreEnBrouillon`, et `trg_lignes_facture_immuable`,
`drizzle/0018_factures.sql:139`). Aucune migration.

## 3. Fait autrement, et pourquoi

- **La garde n'a pas été gardée « par prudence » à côté du geste neuf.** Garder
  `seulesLesLignesCorrigeables` et ajouter une porte pour les lignes du devis
  aurait fait deux règles pour une question (le brouillon) : une rustine.
- **Le bouton d'entrée n'a changé de mot que sur sa réponse.** Une demande
  d'affichage change le texte, et le texte se décide avec lui : la question lui
  a été posée, il a répondu « Modifier la facture » (`FactureClient.tsx:1058`).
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
  un iPhone 13, « Annuler » sort de l'écran sur les deux ; sa réponse : non, on
  n'y touche pas.
- **Le titre de l'écran suit le bouton.** Il a choisi « Modifier la facture »
  pour la porte ; l'écran qu'elle ouvre disait encore « Travaux en plus ». Il
  dit « Facture », le mot que porte déjà l'écran d'une facture sans devis ; les
  deux blocs gardent « Le devis » et « En plus ». Le texte change, la place
  non (`CLAUDE.md` §3).
- **Une ligne négative déjà en base n'est pas réécrite.** Le refus vit à
  l'écriture, comme sur le devis ; une ligne d'avant se retire par sa croix.
  Refuser aussi l'envoi d'une facture qui en porte une ferait une seconde règle
  pour la même question.
- **Après un refus, seule la case envoyée revient de la base.** La ligne
  entière aurait pu reprendre ce que la base garde, mais une autre case de la
  même ligne peut être en train de s'écrire : la remettre effacerait ce que le
  doigt tape.
- **Le devis n'est pas corrigé ici**, alors qu'il a le même défaut par un autre
  chemin (sa ligne part sans qu'on lise la réponse, et le refus lève). Ce n'est
  pas l'écran de sa demande, et la correction y demande la même méthode, rouge
  d'abord : elle est dans `TODO.md`.
- **Toute la ligne du devis se corrige, pas seulement son prix.** Un seul
  balisage de rangée pour les deux blocs porte la description, la quantité et
  l'unité en cases : la quantité sert le forfait fait en partie, qu'il a
  demandé ; la description corrige une faute avant l'envoi. Figer ces trois
  cases sur les lignes du devis serait une condition de plus dans la rangée.
  Sa réponse, le même soir : *« Non laisse tout modifiable »*.
- **Le « + » reste devant « Modifier la facture ».** Il a demandé le mot ; le
  dessin du bouton se décide sur une planche (`CLAUDE.md` §3 bis), et la question
  est en §5.
- **Le tiroir a été corrigé dans le crochet commun**, et pas sur la facture
  seule : les dix-sept écrans qui retirent par lui faisaient reparaître la
  ligne le temps de l'appel. Une ligne reste masquée jusqu'à la réponse de SON
  écriture, et pas au-delà (la note vocale, dont la clé est le chantier, ne doit
  pas rester invisible pour toujours, `useRetraits.ts`). Sur un écran dont la
  liste vient du serveur, la ligne peut encore reparaître le temps du
  rafraîchissement de la page : pas mesuré, et hors de ce lot.
- **La visite guidée n'est pas refaite.** Elle fige des écrans sur une base de
  démonstration amorcée, ce qui demande son « oui » (`TODO.md`).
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
| après ses réponses (le refus du négatif, le retour de la base, le tiroir) | les 13 suites navigateur de l'écran des lignes : 13 sur 13 ; les 23 suites navigateur du tiroir « Annuler » : 23 sur 23 ; `test-ligne-ouverte-facture-e2e` 6 sur 6 ; `test-travaux-supplementaires-db` 18 sur 18, `test-nombres-de-ligne-db` 8 sur 8, `test-facture-sans-devis-db` 21 sur 21, `test-lier-en-forfait-facture-db` vert, `test-montant-ecrivable`, `test-chiffre-saisi`, `test-case-du-prix` verts |
| les rouges vus avant chaque correction de ce soir | le total après un prix refusé (« 600,00 € » au lieu de « 1 140,00 € ») ; le total pendant l'écriture du retrait (« 1 140,00 € puis 840,00 € puis 480,00 € ») ; le bouton (« Travaux en plus ») ; le prix négatif écrit en base (17 sur 18) |
| la batterie entière (`npm run verifier:avant-livraison`), sur son « oui » | **verte** : types, lint, construction, mémoire du dépôt, 729 suites base sur 729, 255 suites navigateur sur 255, la connexion derrière un proxy |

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
| ce que sa demande voulait : retirer (la croix, `factures.ts:1470`), changer le prix (`Prix unitaire ${nature}`), le total qui suit (`factures.ts:2612`) | tenu, sauf pour l'acompte déjà reçu et la porte d'entrée : les trouvailles 1, 2, 3 | le geste joué au navigateur : `test-corriger-la-facture-e2e`, 7 sur 7, dans les 25 suites jouées par `npm run test:e2e -- --seulement "<les 25 motifs>"` (retirer une ligne du devis, changer son prix, le total relu en base) ; les trouvailles plus bas |
| **1.** un acompte reçu face au total corrigé : `sed -n 160,170p src/lib/acomptes-facture.ts` (`netAPayer` ramène l'écart à 0), `sed -n 226,240p` (le refus n'a lieu qu'à la saisie) | un vrai trou, né de ce lot : la pièce partait avec un acompte plus grand qu'elle et « Net à payer 0,00 € » | **corrigé à la racine** : une règle à l'envoi (`acomptes-facture.ts:181`, appelée `factures.ts:2667`), la même que la facture électronique (`facture-x.ts:197`, son refus d'avant supprimé). Rouge puis vert en base (`npx tsx scripts/test-travaux-supplementaires-db.ts` : 16 sur 17, puis 17 sur 17) et au navigateur (`test-corriger-la-facture-e2e` : 6 sur 7, puis 7 sur 7) |
| **2.** la fiche « Reprendre ce devis » : `grep -n "reprise.aJour" FactureClient.tsx`, `sed -n 45,59p src/lib/facture-face-au-devis.ts` | la fiche promettait de remettre les lignes, mais le bouton ne se montre que si un devis plus récent est parti (`FactureClient.tsx:945`, `facture-face-au-devis.ts:53`) | **corrigé** : la fiche (`fiches-mode-emploi/facture.ts`) et `ARCHITECTURE.md` §726 disent que seul « Annuler », dans les six secondes, remet une ligne. `npx tsx scripts/test-mode-emploi.ts` 39 sur 39 |
| **3.** la porte d'entrée : `sed -n 1045,1060p FactureClient.tsx` | le bouton dit toujours « Travaux en plus » (`FactureClient.tsx:1054`) | **à lui**, puis **corrigé sur sa réponse** : relu à `FactureClient.tsx:1054` ; un libellé se décide avec lui (`CLAUDE.md` §3 bis). Il a répondu « Modifier la facture » : `FactureClient.tsx:1058`, rouge puis vert au navigateur (`test-corriger-la-facture-e2e`, son premier cas) |
| **4.** une seconde règle du bloc ? `git grep -n "lignesParBloc\|recoitLaRemise\|ligneDuDevis(" -- src` | `ligneDuDevis` répondrait à la question de `lignesParBloc` | **écarté comme doublon**, avec ce qui a été lu : `git show origin/main:src/lib/lignes-corrigeables.ts` rend `return factureNeeSansDevis(facture) \|\| ligne.supplement === true`, dont `ligneDuDevis` (`bloc-de-la-ligne.ts:64`) est la négation exacte : le lot a renommé la règle sans en ajouter. `recoitLaRemise` (`reduction-devis.ts:125`) répond à une autre question (la remise vaut aussi sans devis). **Le commentaire faux corrigé** (`TravauxSupplementairesClient.tsx:340`) |
| **5.** la place d'« Annuler » : `grep -n "<TiroirDesRetires" TravauxSupplementairesClient.tsx`, `grep -n "\.atlas-tiroir" -A20 src/app/globals.css` | « Annuler » s'ouvre sous toute la carte des catégories, et la fiche disait « en bas de l'écran » | **mesuré au navigateur** sur un iPhone 13 (664 px visibles), version bâtie : « Annuler » à 1 191 px (aucun travail en plus) et 1 905 px (trois) sur la facture, à 1 305 px sur le devis complet de `main`. La pile suit les lignes (`globals.css:747-771`) et une ligne mesure environ 350 px : la remonter sous la carte du devis ne suffirait pas. **La fiche corrigée** (« sous les lignes ») ; le geste est le même sur dix-sept écrans (`grep -rln "TiroirDesRetires" src/app src/components`) : une planche d'abord, à lui (§5) |
| **6.** `sed -n 17,36p travaux-supplementaires/page.tsx`, `sed -n 336,343p facture/actions.ts` | deux commentaires disaient que l'écran n'écrit que sur les suppléments | **corrigés** ; `git grep -n -i "seules lignes marquées" -- src` rend 0 |
| **7.** `git grep -n "detailDeLaLigne" -- src` | `FactureClient.tsx:977` renvoyait aux travaux en plus, qui ne l'emploient plus | **corrigé** ; `git grep -n "la même règle que sur les travaux en plus" -- src` rend 0 |
| **8.** `git grep -n "lignes-corrigeables" -- drizzle` | `drizzle/0086_facture_sans_devis.sql:38` cite le fichier renommé, et l'inventaire ne lisait pas `drizzle/` | **la commande élargie** (`-- src scripts drizzle`, 3) ; le commentaire de colonne **laissé** : une migration passée ne se réécrit pas (§3) |
| **9.** `sed -n 12968,12981p TODO.md` | « les lignes d'origine, en lecture seule » encore donné pour acquis | **corrigé** : la note de révision du 17 décembre sous la ligne ; `npx tsx scripts/test-todo-sans-titre-menteur.ts` vert |
| **10.** `grep -n "enChoix: false" TravauxSupplementairesClient.tsx` | la mémoire et la fiche décrivaient un forfait de deux lignes du devis, qu'aucun écran n'offre | **corrigé** : relu à `TravauxSupplementairesClient.tsx:940` ; `ARCHITECTURE.md` §726 et la fiche disent que le dépôt l'accepte et que l'écran ne propose que les travaux en plus |
| **11.** `git diff --name-only origin/main...HEAD \| wc -l` | 27 écrits, 26 rendus | **corrigé** : `git diff --name-only origin/main...HEAD`, rejouée après la règle du trop-reçu, rend 29 |
| **12.** `git grep -l "travaux-supplementaires\|ajouter-travaux-supplementaires" -- 'scripts/*-e2e.ts' \| wc -l` | 12 écrits, 13 rendus | **corrigé** : `git grep -l "travaux-supplementaires\|ajouter-travaux-supplementaires" -- 'scripts/*-e2e.ts'` rend 13, la suite neuve comprise |
| **13.** `grep -n "tenirLaMainDoeuvre(" TravauxSupplementairesClient.tsx` | 3 écrits, 4 lignes rendues | **corrigé** : la définition (`:307`) et trois appels (`:331`, `:539`, `:666` depuis le retour de la base) |
| ce qu'elle n'a pas pu vérifier : ce que voit le téléphone (« Annuler » hors de l'écran) | rien : elle n'a pas pu ouvrir l'écran | **joué par la session** au navigateur, sur la version bâtie : voir la trouvaille 5 |
| ce qu'elle n'a pas pu vérifier : un envoi pendant que la pile est ouverte | rien : il faut le jouer au navigateur | **lu, pas joué** : la pile écrit au démontage de l'écran (`useRetraits.ts:217-222`), et Next.js joue les actions serveur une à une (`app-call-server.js` réexporte `sequential-call-server`, `app-router-instance.js:166-172`, `next.config.ts:93` sans `concurrentRouterQueue`) : le retrait part avant l'envoi pressé ensuite. Le refus du trop-reçu relit de toute façon les lignes en base à l'envoi (`factures.ts:2667`) |
| ce qu'elle n'a pas pu vérifier : les autres lecteurs de `factures.total_ttc`, réécrit seulement à l'envoi | rien : elle ne les a pas lus jusqu'au bout | **lus jusqu'au bout** : `fiche-client.ts:345` et `:694`, `rappels.ts:264` filtrent `emise` ; Terminés (`termines-par-mois.ts:123-147`) ne prend le total de la facture que si elle est émise, sinon celui du devis (`factures.ts:2876`) ; `mon-annee.ts:135` passe par la même règle. Aucun écran ne montre le total gardé d'un brouillon |
| ce qu'elle n'a pas pu vérifier : les suites, `tsc` et ESLint | rien : la consigne de la revue les lui interdit | **joués par la session** : §4 ; `npx tsc --noEmit` à 0, `npx eslint` à 0 sur les fichiers touchés |

**La seconde revue**, le même soir, sur le lot complété par ses réponses (le
bouton, le refus du négatif, le retour de la base). Le même skill, sans la
conversation. Douze trouvailles, toutes relues dans le code.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| **1.** `grep -c "Modifier la facture\|qui n'a pas été faite" docs/assistant-questions-reponses.md` | la liste des réponses de l'assistant, engendrée des fiches, portait l'ancien bouton et la phrase fausse du forfait (`docs/assistant-questions-reponses.md:441`, `:755`) | **corrigé** : `npx tsx scripts/engendrer-questions-reponses.ts`, 564 questions ; `grep -c "Modifier la facture" docs/assistant-questions-reponses.md` rend 16, et le diff ne porte que ce lot |
| **2.** `git grep -l "croix-ligne" -- 'scripts/*-e2e.ts' \| xargs grep -l travaux-supplementaires` | la croix n'était jouée au navigateur que sur les lignes du devis ; elle sert aussi les travaux en plus, la facture sans devis et la ligne ouverte (`TravauxSupplementairesClient.tsx:876`) | **corrigé** : trois cas neufs, au geste. `test-corriger-la-facture-e2e` (un travail en plus retiré, 600 puis 480 €, la base le perd) dans les 23 suites du tiroir, vertes ; `test-ligne-ouverte-facture-e2e` (la ligne sans devis, la ligne ouverte jamais écrite), 6 sur 6 |
| **3.** `sed -n 1055,1063p 'src/app/chantiers/[id]/facture/FactureClient.tsx'` | l'écran de la facture et l'écran des lignes sans devis n'étaient pas regardés | **regardés** : `npm run voir` sur les trois écrans, version bâtie (ligne « écrans regardés »). Le bouton dit « Modifier la facture » (`FactureClient.tsx:1058`) ; sans devis, chaque ligne a sa croix et rien ne déborde |
| **4.** `npm run niveau` | 87 écrans atteints, aucun dit regardé ni « pas vérifiable ICI » | **dit dans l'inventaire** : pas regardés un à un, tenus par la batterie entière ; le lien de ce lot avec dix-sept d'entre eux est `useRetraits`, et ses 23 suites sont jouées (`git grep -l "useRetraits(" -- src`) |
| **5.** `grep -n "BATTERIE" PROJECT_STATE.md TODO.md` | la mémoire disait la batterie attendue alors que son « oui » était écrit | **corrigé** après la batterie : `PROJECT_STATE.md:3`, l'entrée de `TODO.md` et l'en-tête de ce document disent son résultat (§4) |
| **6.** `grep -c "enBase" docs/lot-corriger-la-facture.html` | la page publiée ne portait pas ses réponses | **corrigé** : `node scripts/md-en-page.mjs docs/lot-corriger-la-facture.md`, rejouée au dernier état |
| **7.** `git grep -n "r.enBase" -- src` | trois nombres ne se retrouvaient pas : les fichiers du lot, `r.enBase` (3 et non 2), la commande du `montant` qui rendait 8 | **corrigé** : `git grep -n "r.enBase" -- src` rend 3 (`actions.ts:470`, `TravauxSupplementairesClient.tsx:546`, `:547`) ; la preuve du `montant` passe par `grep -n "r\.montant" TravauxSupplementairesClient.tsx`, 0 ; le compte des fichiers rejoué sur le commit |
| **8.** `sed -n 1400,1412p src/server/repositories/factures.ts` | la facture redisait les refus de la règle par le signe : un doublon partiel de `nombreDeLigneLu` | **corrigé à la racine** : `lireLeNombreDeLigne` (`montant-ecrivable.ts`) rend sa raison, `nombreDeLigneLu` la reprend, la facture la lit (`factures.ts:1402`) ; l'import de `chiffreCanonique` part. `npx tsx scripts/test-nombres-de-ligne-db.ts` 8 sur 8, un cas neuf qui tient les trois raisons |
| **9.** `grep -n "succes: true" 'src/app/chantiers/[id]/facture/actions.ts'` | `ResultatTravaux` gardait un `montant?` que plus aucune action ne rend | **corrigé** : le champ part ; `npx tsc --noEmit` à 0 |
| **10.** `grep -n "export async function majLigneDeFacture" src/server/repositories/factures.ts` | des renvois `fichier:ligne` périmés | **corrigé** : chacun recalculé par `grep -n` sur le code final (`factures.ts:1354`, `:1460`, `:1501`, `:1564`, `:1734`, `:1764`, `:2054`, `:2667` ; l'écran `:917`) |
| **11.** `git grep -l "useRetraits(" -- src \| grep -v useRetraits.ts \| wc -l` | « dix-sept écrans » écrit dans `TODO.md` sans sa commande | **corrigé** : la commande est sur la ligne de `TODO.md`, elle rend 17 |
| **12.** `git grep -n "Travaux en plus" -- appli/scripts` | l'en-tête de l'outil de la planche du forfait et son surtitre portaient l'ancien nom | **corrigé** : `appli/scripts/facture-lier-en-forfait/figer.mjs:1` et `composer.mjs` (« Facture ») ; `node --check` sur les deux. La visite guidée (`visite-guidee/parcourir.mjs:226`) attend son « oui » (§5) |
| ce qu'elle n'a pas pu vérifier : les suites et la batterie | rien : la consigne de la revue les lui interdit | **joués par la session** : §4 |
| ce qu'elle n'a pas pu vérifier : la ligne retirée qui reparaît le temps de l'appel (`useRetraits.ts:166-167`, avant la correction, vidait la pile avant d'écrire) | une hypothèse, que seul l'écran tranche | **mesuré, vrai, corrigé** : un observateur sur le total dans `test-corriger-la-facture-e2e` a vu « 1 140,00 € puis 840,00 € puis 480,00 € » ; `useRetraits` garde masqué ce qu'il écrit (`enEcriture`), puis le cas est vert, et les 23 suites du tiroir aussi |
| ce qu'elle n'a pas pu vérifier : la description, la quantité et l'unité des lignes du devis, en cases | une question pour lui | **à lui**, tranché : tout reste modifiable (§3) ; lu à `TravauxSupplementairesClient.tsx:847`, `:882`, `:891` (`fige={false}`) |
| ce qu'elle n'a pas pu vérifier : le « + » de « Modifier la facture » | une question de dessin | **regardé** (`npm run voir`), **à lui** : une planche d'abord (§5) |

## La mesure

| | |
|---|---|
| trouvé par la revue : 25 | la première, 13 : une corrigée dans le code (1), onze dans les commentaires, l'aide, la mémoire et les inventaires, une laissée à sa décision puis faite sur sa réponse (3). La seconde, 12 : deux dans le code (le doublon partiel du refus, le champ mort), deux en suites neuves ou écrans regardés, huit dans la mémoire, la liste de l'assistant et les inventaires ; et une hypothèse qu'elle n'a pas pu trancher, mesurée vraie au navigateur puis corrigée (le tiroir) |
| trouvé par le patron après livraison : 0 | à remplir par la session qui corrigera un oubli qu'il signale sur ce lot |

## 5. Ce qui reste ouvert

| | Qui tranche |
|---|---|
| ~~Le libellé du bouton « Travaux en plus »~~ | **tranché** : « Modifier la facture », fait |
| ~~« Annuler » hors de l'écran sur le téléphone~~ | **tranché** : non, la pile reste sous les lignes |
| ~~Une facture en brouillon payée au-delà de son total corrigé~~ | **tranché** : non, l'affichage reste ; l'envoi refuse |
| **La visite guidée** fige encore l'écran d'avant (le bouton « Travaux en plus », les lignes du devis en texte). La refaire demande une base de démonstration amorcée | son « oui » |
| **« dont main d'œuvre » ne suit pas exactement une ligne de main d'œuvre retirée** : il reste sous le total. La racine demande une migration (le drapeau de la main d'œuvre sur `lignes_facture`) | lui |
| ~~Le prix négatif~~ | **tranché** : oui, refusé, fait |
| **Le même refus muet sur l'écran du devis** : un prix négatif y est refusé en base, mais la case le garde et le total le compte, sans phrase (`TODO.md`) | une session, rouge d'abord, un lot à part |
| **Le « + » devant « Modifier la facture »** : il venait de « Travaux en plus », qui ajoutait ; un crayon dirait mieux « modifier ». Une planche d'abord | lui |
| ~~Toute la ligne du devis se corrige~~ (description, quantité, unité, prix) | **tranché** : *« Non laisse tout modifiable »*, rien ne change |
| ~~La batterie entière~~ (niveau 3, l'argent) | **verte** le 17 décembre, sur son « oui » (§4) |
