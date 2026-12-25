# Les jours d'école : un seul calendrier, plusieurs périodes d'un coup (25 décembre 2026)

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| « Du » et « Au » : un seul calendrier | **fait** | `LignePeriode`, `src/app/reglages/FicheApprenti.tsx` : deux boutons ouvrent `MoisDEcole` sous la ligne ; la règle : `toucherLaLigne`, `src/lib/jours-d-ecole.ts` |
| plusieurs périodes d'un coup, sans que le mois se ferme | **fait** | « Ajouter une période » ouvre le lot (`data-atlas="lot-de-periodes"`) ; la règle : `toucherLeLot`, `periodesDuLot`, `motDuLot` |
| sans limite de période | **fait** | `MAX_PERIODES_ECOLE` et son refus supprimés de `relirePeriodesDEcole` (l'écran, l'action `src/app/reglages/actions.ts:839`, l'import `src/lib/calendrier-ecole-lu.ts`) ; et la base les écrit en une instruction (`remplacerJoursDEcole`, `src/server/repositories/absences-equipe.ts`), elle tombait vers 13 000 |
| rien de touché ne se perd | **fait** (trouvé par la revue) | fermer le mois pose le lot dans les lignes, « Valider » l'enregistre avec elles (`poserLeLot`, `valider`, `FicheApprenti.tsx`) |
| pas de doublon | **tenu** | un seul mois (`MoisDEcole`) sert trois gestes ; l'ajout sans doubler vit dans `ajouterDesPeriodes`, que l'import appelle aussi |
| écran regardé | **vu** | serveur de démo, fiche de Léa, à 390 px : le lot de deux périodes, les lignes posées, « Du » rouvert, « Sur le calendrier » |

## La demande

> Très bien tu peux coder ça sans limite de période

Puis :

> Pas de rustine pas de doublon tout corriger à la racine

« Ça » : la variante « A, plusieurs d'un coup » de `appli/soignee/ecole-du-au.html`, née de sa réponse du même jour :

> Oui la À mais il faut pouvoir ajouter plusieurs période d'un coup sans que ça ferme on clique le 8 puis le 15 puis le 23 et le 27 ensuite on clique ajouter et ça ajoute les deux période d'un coup

## Ce qui a été fait

- **La fiche** : « Ajouter une période » ouvre le mois sous la liste, qui reste
  ouvert. Chaque paire de touchers fait une période ; un jour d'une période en
  attente, retouché, la retire ; un jour déjà enregistré ne bouge pas. Le
  bouton dit ce qu'il pose (« Ajouter les 2 périodes ») ; sans rien en attente,
  « Fermer ». « Du » ou « Au » d'une ligne rouvre le même mois pour ses deux
  dates, et se referme sur le second toucher.
- **Le mois** : `MoisDEcole` ne lit plus les périodes ; chaque geste lui donne
  sa peinture (`peintureDuJour` : bout cerclé, jours ouvrés entre plus pâles,
  jours déjà pris) et ce que fait un toucher.
- **Sans limite** : la relecture n'a plus de plafond de nombre ; l'import lit
  tout ce que le document porte.

## Ce que la correction a supprimé

- les deux `<input type="date">` de `LignePeriode` (`grep -c 'type="date"' src/app/reglages/FicheApprenti.tsx` : 0) ;
- la ligne vide qu'« Ajouter une période » créait ;
- `MAX_PERIODES_ECOLE` et son refus « Trop de périodes d'un coup. » ;
- dans l'import, la branche « Ce document porte trop de périodes pour un
  calendrier d'école. », qui ne pouvait plus se produire ;
- le calcul inline de `ajouterLues` (dédoublonner, trier), remplacé par
  `ajouterDesPeriodes` ;
- dans `MoisDEcole`, le calcul des jours choisis (`joursDesPeriodes`), monté
  d'un cran dans la fiche, une seule fois pour les trois gestes ;
- une coupe en temps universel dans `scripts/test-calendrier-ecole-lu.ts`, une
  autre dans `MoisDEcole`, et leurs deux lignes de dette dans
  `scripts/test-jour-du-patron.ts` ;
- dans `MoisDEcole`, la grille recalculée (décalage du lundi, nombre de cases)
  et la copie locale de `moisDecale` : la grille vient de `grilleDuMois`
  (`src/lib/mois.ts`), le pas de `moisVoisin` (`src/lib/periode.ts`) ; la dette
  `moisDecale: 1` sort de `scripts/_doublons.mjs` ;
- `moisAffichable`, une règle écrite dans l'écran, remplacée par
  `moisDuCalendrierDEcole` dans `src/lib`, qui borne aussi vers le haut ;
- l'écriture ligne à ligne de `remplacerJoursDEcole` (cinq paramètres par
  période), remplacée par une seule instruction depuis deux tableaux ;
- les trois `setLot(null)` qui jetaient un lot touché sans un mot ;
- dans le mode d'emploi de l'assistant, « « Ajouter une période » et ses deux
  dates », qui décrivait l'ancien geste.

## Fait autrement que la planche, et pourquoi

- **Le mois d'une ligne se referme sur le second toucher, sans délai** : la
  planche attendait 650 ms ; un `setTimeout` d'attente est un pansement
  (`CLAUDE.md` §4 quater). La ligne écrite montre le résultat.
- **Douze mois devant soi, comme avant** : « sans limite de période » est lu
  comme le nombre de périodes. La fenêtre du mois
  (`fenetreDuCalendrierDEcole`, douze mois) n'a pas bougé ; à lui de dire s'il
  voulait aussi l'ouvrir.
- **Un lot touché n'est jamais jeté** : dans la planche, retoucher « Ajouter une
  période » le jetait. Sa règle du 24 décembre (« pouvoir faire marche arrière
  à chaque fois ») va dans l'autre sens : le lot se pose dans les lignes, et
  une ligne de trop se retire par sa croix.

## Les inventaires

| Liste | Commande | Nombre |
|---|---|---|
| fichiers du lot | `git diff --name-only origin/main` (le document compris) | 16 : 4 sous `src/lib`, 1 sous `src/server`, 1 écran, 6 scripts, 4 documents |
| exports neufs | `git diff origin/main -- src/lib/jours-d-ecole.ts \| grep -E "^\+export"` | 10 : `PeriodeEnAttente`, `toucherLeLot`, `periodesDuLot`, `ajouterDesPeriodes`, `motDuLot`, `toucherLaLigne`, `fenetreDuCalendrierDEcole`, `moisDuCalendrierDEcole`, `PeintureDuJour`, `peintureDuJour` |
| exports supprimés | `git diff origin/main -- src \| grep -E "^-export"` | 1 : `MAX_PERIODES_ECOLE` (`grep -rn MAX_PERIODES_ECOLE src scripts` : 0) |
| appelants de `relirePeriodesDEcole` | `grep -rln "relirePeriodesDEcole(" src` | 4 : la fiche, l'action, l'import, la règle elle-même |
| appelants de `remplacerJoursDEcole` | `grep -rln "remplacerJoursDEcole(" src scripts` | 3 : lui-même, l'action, sa suite base |
| appelants de `lireReponseCalendrierEcole` | `grep -rln "lireReponseCalendrierEcole(" src scripts` | 3 : le service IA (renvoie le résultat tel quel), sa suite, elle-même |
| écrans qui montent la fiche | `grep -rln FicheApprenti src --include=*.tsx` | 1 : `src/app/reglages/VosSalaries.tsx` (Réglages, Équipe) |
| suites qui touchent ces fichiers | `grep -rln "jours-d-ecole\|calendrier-ecole-lu\|FicheApprenti\|lireCalendrierEcole\|validerFicheApprenti\|remplacerJoursDEcole" scripts` | 7, toutes jouées (ci-dessous) |
| le même geste ailleurs (deux dates Du, Au) | `git grep -n 'type="date"' -- src/app` | les absences d'Équipe (`AbsencesEquipe.tsx:407,420`) : planche d'abord, à lui de dire |

## Ce que chaque modification peut casser ailleurs

| Modification | Ce qui l'emploie | Vérifié par |
|---|---|---|
| plus de plafond dans `relirePeriodesDEcole` | l'action « Valider » (`actions.ts:839`), l'import | `test-jours-d-ecole` (61 relues, rouge sur l'ancienne règle) ; `test-calendrier-ecole-lu` (70 lues, 70 rendues) ; `test-apprentie-ecole-e2e` |
| `remplacerJoursDEcole` en une instruction | l'action « Valider », seule | `test-absences-equipe-repo` sous `atlas_app` : 14 000 périodes écrites ; **rouge sur l'ancien code** (« Failed query », trop de paramètres), vert après ; les 12 autres cas du fichier verts ; `test-equipes-par-jour-db`, `test-jours-travailles-repo`, `test-absences-equipe` verts |
| branche « trop de périodes » retirée de l'import | `src/server/ai/services/lire-calendrier-ecole.ts:48` renvoie le résultat tel quel (`grep -rn "trop de périodes" src scripts` : 0) | `test-calendrier-ecole-lu`, `test-appel-fournisseurs-ia` |
| `MoisDEcole` prend une peinture et `grilleDuMois` | ses trois appels, tous dans `FicheApprenti.tsx` ; `grilleDuMois` de `mois.ts` n'a pas changé | `npx tsc --noEmit` : 0 ; l'écran regardé après le changement de grille (lundi en tête, janvier 2027) |
| le lot se pose au lieu d'être jeté ; « Valider » le compte | la fiche seule | cas e2e neuf « Valider avec le mois encore ouvert » |
| le mode d'emploi réécrit | l'assistant, qui le récite ; `docs/assistant-questions-reponses.md` réengendré | `test-mode-emploi` : 39 verts (ses preuves visent toujours des textes de l'écran) |

## Les tests

- `npx tsx scripts/test-jours-d-ecole.ts` : vert ; contre l'ancienne
  `src/lib/jours-d-ecole.ts` : 8 rouges. La fenêtre du calendrier a son cas
  (changement d'année, bornes des deux côtés).
- `test-absences-equipe-repo` (sous `atlas_app`, la RLS traversée) : 13 sur 13,
  dont le cas neuf, vu rouge avant la correction.
- `test-calendrier-ecole-lu`, `test-jour-du-patron`, `test-absences-equipe`,
  `test-equipes-par-jour-db`, `test-jours-travailles-repo`, `test-mode-emploi`,
  `test-appel-fournisseurs-ia` : verts.
- `npm run test:e2e -- --seulement "apprentie-ecole"` (base montée, version
  bâtie) : **5 sur 5**, dont les deux cas neufs : deux périodes touchées sur un
  mois puis « Ajouter les 2 périodes » ; et « Valider » avec le mois encore
  ouvert. Sur l'ancien écran ils ne peuvent qu'échouer (`lot-de-periodes`
  n'existe pas) : pas joués. La suite remet maintenant en vie les jours d'école
  que « Valider » avait retirés (trouvé par la revue).
- Gardes : `test-pas-de-doublon` (dette locale 44 noms, `moisDecale` sorti),
  `test-pas-de-code-mort`, `test-couches`, `test-pas-de-pansement`,
  `test-chartes-lisibles`, `test-todo-sans-titre-menteur` : verts.
  `npx tsc --noEmit` : 0 erreur ; `eslint` des trois fichiers de code : 0.
- `npm run niveau` : **niveau 3** : `npm run verifier:avant-livraison`, sur son
  « oui ».

## La revue indépendante

Le skill `revue-des-oublis`, un agent qui n'a vu ni la conversation ni les
conclusions. 9 trouvailles, chacune relue dans le code :

| # | Trouvaille | Suite donnée |
|---|---|---|
| 1 | « Valider » ignorait le lot : quatre jours touchés, puis « Valider », rien d'enregistré, sans un mot | **corrigé** : `valider` relit les lignes ET le lot ; cas e2e neuf |
| 2 | retoucher « Ajouter une période », une ligne ou l'autre vue jetait le lot | **corrigé** : `poserLeLot` les pose dans les lignes (sa règle du 24 décembre) ; la planche faisait pareil, écrit ci-dessus |
| 3 | l'e2e effaçait les lignes neuves mais ne remettait pas en vie celles que « Valider » avait retirées | **corrigé** : `deleted_at` remis à NULL sur les lignes vivantes d'avant |
| 4 | le mode d'emploi de l'assistant décrivait l'ancien geste | **corrigé** : `fiches-mode-emploi/entreprise.ts`, document réengendré, `test-mode-emploi` vert |
| 5 | le commentaire disait le nombre borné, rien ne le bornait ; et l'écriture tombait au-delà d'environ 13 000 périodes (65 535 paramètres) | **corrigé à la racine** : une seule instruction, quel que soit le nombre, et le commentaire dit la seule borne restante (15 Mo de requête) ; cas base vu rouge puis vert |
| 6 | `TODO.md`, `CHANGELOG.md`, `ARCHITECTURE.md` pas tenus | **corrigé** : entrée du jour, tâche réécrite, §770 |
| 7 | les absences d'Équipe gardent deux `type="date"` | **écarté pour ce lot** : un autre écran et un geste neuf, donc planche d'abord (`CLAUDE.md` §3 bis) ; la question lui est posée, et elle est inscrite au `TODO.md` |
| 8 | `MoisDEcole` recalculait la grille d'un mois | **corrigé** : `grilleDuMois` de `src/lib/mois.ts` ; le doublon `grilleDuMois` entre `calendrier.ts` et `mois.ts` existait avant le lot (`docs/doublons-et-rustines.md:154`) et reste hors périmètre |
| 9 | `moisAffichable`, règle écrite dans l'écran, sans borne haute | **corrigé** : `moisDuCalendrierDEcole` dans `src/lib`, bornée des deux côtés, avec son cas |

Ce qu'elle n'a pas pu vérifier, et qui l'a été ici : un très gros envoi (le cas
base des 14 000) ; l'écran (regardé) ; la base de démonstration (l'e2e la rend
maintenant telle qu'elle était).

## La mesure

| | |
|---|---|
| trouvé par la revue : 9 | 8 corrigés, 1 écarté pour ce lot (les absences, planche d'abord) |
| trouvé par le patron après livraison : 0 | |

## Ce qui reste ouvert

| | Qui |
|---|---|
| la batterie (niveau 3), puis `main` | lui : son « oui » |
| la fenêtre de douze mois du calendrier : l'ouvrir aussi ? | lui |
| le même geste pour les absences d'Équipe (`src/app/reglages/AbsencesEquipe.tsx`) | lui |
| l'import d'un vrai calendrier de CFA, en photo et en PDF | pas vérifiable ICI sans clé ; à jouer sur son espace |
