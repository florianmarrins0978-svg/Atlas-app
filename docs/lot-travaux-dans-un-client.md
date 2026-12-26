# « Travaux à faire » dans « Un client », comme dans « Autre chose »

26 décembre 2026. Ta capture de « Poser » sur Juju, onglet « Un client » : on ne pouvait pas y écrire les travaux à faire.

## Le verdict

| | Verdict | Ce que la correction a supprimé | Fichier |
|---|---|---|---|
| Écrire les travaux à faire sous « Un client » | **Fait** : le bloc d'« Autre chose » (liste, champ « Ajouter un travail », le « + », la croix pour retirer) apparaît sous le client choisi, et sous la fiche d'un nouveau client. Les travaux arrivent sur la fiche d'intervention du chantier posé, où « Ajouter un travail » les complète ensuite | le bloc écrit dans « Autre chose » seul (son état, son geste `ajouterLeTravail`, son dessin) : il est sorti tel quel dans `TravauxAvantLaPose`, que les deux onglets montent ; la copie est vérifiée identique ligne à ligne | `src/app/planning/AjoutDunClient.tsx` |
| Une seule règle pour les travaux écrits avant de poser | **À la racine** : `travauxDeLaSaisie`, à côté de `refusDuTravail`, relit la liste pour les deux onglets, avant toute écriture : un travail refusé ne crée pas de fiche client | la boucle de validation écrite dans `poserDuTempsAction` ; les deux `?? []` sur une liste que l'écran envoie toujours | `src/lib/taches-du-devis.ts` |
| Une seule pose d'un chantier neuf | **À la racine** (trouvé par la revue) : « Un client », « Autre chose » et « Le prévoir » posent par `poserUnChantierNeuf` : la durée, la place, l'agenda | la seconde rédaction de la pose dans `poserDuTempsAction` (`creerChantier`, `planifierChantier`, `porterChantierDansAgenda`, les deux mêmes calculs) et ses imports | `src/server/repositories/pose-d-un-client.ts:30`, `src/app/planning/actions.ts` |
| Des tests en base qui éprouvent les vrais gestes | **À la racine** : les deux gestes du planning vivent entiers dans le dépôt (`trouverEtPoserLeClient`, `poserDuTempsSurLeJour`), que les actions et la suite base appellent | la copie de la suite des appels que `test-poser-un-client-db.ts` écrivait à la main, sans le nom du chantier (`nomDuChantier`) ni l'agenda : elle éprouvait un geste qui n'était plus celui de l'écran ; « Autre chose » n'avait aucune suite base (trouvé par la revue) | `src/server/repositories/pose-d-un-client.ts`, `scripts/test-poser-un-client-db.ts` |
| Le client touché reçoit le chantier, et ses travaux | **Corrigé à la racine** (trouvé par la revue ; le défaut était là avant le lot) : l'écran n'envoyait que le nom du client touché ; entre deux homonymes qu'aucune coordonnée ne sépare, la reconnaissance par le nom prend le plus récent (`src/lib/rapprochement-client.ts:191`), donc toucher l'ancien des deux « M. Bernard » posait le chantier chez l'autre. Le client touché part maintenant par son identifiant, lu par `getClient` sous la RLS | l'envoi du nom pour un client touché (`nom: retenu?.nom ?? saisie`) | `src/app/planning/AjoutDunClient.tsx:455`, `src/server/repositories/pose-d-un-client.ts:115` |
| La fiche d'aide « Poser directement un client » | **Mise à jour** : elle dit « Travaux à faire », et sa preuve vise le bloc | la preuve `data-atlas="temps-ajouter-travail"` d'une autre fiche, devenue fausse quand le repère s'est composé | `src/lib/fiches-mode-emploi/planning.ts` |

## Ce qui a été fait autrement, et pourquoi

| | |
|---|---|
| **pas de planche** | `CLAUDE.md` §3 bis veut une maquette avant le code. Ici le bloc existe déjà sous « Autre chose », tu l'as désigné (« comme il y a dans autre chose »), et il est repris sans changer un trait ; puis ton second message demandait le code et des tests en base. La place choisie est la seule qui reprenne « Autre chose » : sous les champs du client, au-dessus de « Durée du chantier ». Si tu la veux ailleurs, c'est une ligne |
| **pas sous un chantier « en attente d'un jour »** | il existe déjà, avec sa fiche : ses travaux sont ceux de son devis (qui les remplace dès qu'il part) ou ceux écrits sur sa fiche, que « Ajouter un travail » complète une fois posé (`ajouterTravailALaMain`, `src/server/repositories/devis.ts:1435`). Les réécrire ici aurait fait une seconde liste. Le bloc n'apparaît que lorsque le geste crée le chantier : un client reconnu, ou un nouveau dont la fiche s'ouvre (`src/app/planning/AjoutDunClient.tsx:401`). **C'est un choix, et il est à toi** : voir « Ce qui reste ouvert » |
| **ce qui n'est pas à l'écran ne part pas** | même règle que les cases de la fiche d'un nouveau client : pendant que la recherche tourne, ou quand la liste des noms est à l'écran, le bloc s'efface et ses travaux ne partent pas (`src/app/planning/AjoutDunClient.tsx:447`) ; ils restent écrits, et reviennent avec le client choisi |
| **le composant ne s'appelle pas `TravauxAFaire`** | ce nom est déjà celui du bandeau de la fiche d'intervention (`src/app/planning/TravauxAFaire.tsx:134`) : deux choses différentes sous un même nom. Il s'appelle `TravauxAvantLaPose` |
| **les repères des suites** | « Autre chose » garde les siens (`temps-travail`, `temps-ajouter-travail`, `temps-travail-ecrit`) ; « Un client » a les mêmes, préfixés `client-`. L'exception de forme du « + » (9 px, collé au champ) suit le même bouton (`scripts/test-boutons-arrondis.ts`) |
| **la suite de l'hivernage n'est pas réécrite** | la revue l'a signalée comme le même défaut. Elle appelle en une ligne `poserLeClientSurLeJour`, la fonction unique que l'action appelle (`src/app/clients/[id]/actions-hivernage.ts:126`, `scripts/test-hivernage-db.ts:147`) : elle ne recopie aucune suite d'appels. Les contrôles d'entrée de « Le prévoir » ne bougent pas dans ce lot |

## La demande

> il faut pouvoir rajouter travaux à faire comme il y a dans autre chose.

Puis, pendant le lot :

> Je veux pas de rustine pas de doublon tout corriger à la racine, des test en base pour être sûr que ça ne casse rien ailleurs et que tout fonctionne correctement

## Les inventaires

| Liste | Commande | Nombre |
|---|---|---|
| fichiers de code du lot | `git diff --name-only origin/main -- src scripts` | 9 |
| écrans atteints | `npm run niveau` (ligne « Écrans atteints ») | 42 ; niveau 3, par `src/lib/taches-du-devis.ts` (104 points d'entrée) |
| qui pose un chantier neuf sur un jour | `git grep -n 'quand === "journee" ? 2 : 1' -- src scripts` | 1 (2 avant : `poserDuTempsAction` avait la sienne) |
| qui pose un client sur un jour (`poserLeClientSurLeJour`) | `git grep -n "poserLeClientSurLeJour(" -- src scripts` (hors définition) | 3 : `actions-hivernage.ts:126`, `test-hivernage-db.ts:147`, `trouverEtPoserLeClient` |
| qui appelle les deux actions de « Poser » | `git grep -nE "poser(UnClient\|DuTemps)Action\(" -- src scripts` (hors définition) | 2 : `AjoutDunClient.tsx:133` et `:448` |
| où la règle d'un travail est lue | `git grep -n "refusDuTravail(" -- src` | 4 : sa définition, `travauxDeLaSaisie`, le « + » de l'écran, `ajouterTravailALaMain` |
| boucles qui relisent une liste de travaux saisis | `git grep -n "refusDuTravail(brut" -- src` | 1 (2 avant le lot) |
| montages de l'écran touché | `git grep -n "<AjoutAuJour" -- src` | 2 : la carte du jour (`CarteDuJour.tsx:1049`), la liste des jours (`PlanningClient.tsx:2199`) |
| suites navigateur qui ouvrent ou mènent le geste « Poser » | `grep -rlE 'data-atlas="ajouter"\|data-qui\|poser-le-client\|poser-le-temps\|voie-temps\|voie-client\|temps-travail\|client-travail\|nom-du-client\|quoi-cest' scripts/*e2e*.ts` | 7 : `bloquer-sans-devis`, `deplacer-sur-le-calendrier`, `devis-expire`, `planning`, `planning-memoire`, `poser-a-sa-place`, `poser-une-date` |
| composants de ce nom déjà dans `src/` | `git grep -nw "TravauxAFaire" -- src` (déclarations) | 1, d'où le nom `TravauxAvantLaPose` |
| suites base qui recopiaient le geste d'une action | `grep -c "creerChantier\|planifierChantier" scripts/test-poser-un-client-db.ts` | 0 après le lot (2 avant) |
| gardes de forme rejouées | `for t in test-pas-de-doublon test-pas-de-code-mort test-couches test-pas-de-pansement test-boutons-arrondis test-boutons-pleins test-une-seule-recherche test-chartes-lisibles test-aucune-fleche test-nom-cause test-toujours-un-retour test-actions-serveur-sans-export-de-type test-chiffre-dans-la-case test-mode-emploi test-todo-sans-titre-menteur; do npx tsx scripts/$t.ts; done` | 15 |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui l'emploie | Ce qui y a été joué |
|---|---|---|---|
| `travauxDeLaSaisie` (la règle des travaux saisis avant la pose) | `git grep -n "refusDuTravail(brut" -- src` : une seule boucle ; `ajouterTravailALaMain` ajoute un travail à la fois et garde sa lecture | `git grep -n "travauxDeLaSaisie" -- src scripts` : `trouverEtPoserLeClient`, `poserDuTempsSurLeJour` | `npx tsx scripts/test-poser-un-client-db.ts` : 20 réussis, dont les refus (trop long, vide, 101 travaux) sous les deux onglets ; `npx tsx scripts/test-travaux-a-la-main-db.ts` : 12 réussis |
| `poserUnChantierNeuf`, la pose commune | `git grep -n 'quand === "journee" ? 2 : 1' -- src scripts` : 1 | `git grep -n "poserUnChantierNeuf(" -- src` : `poserLeClientSurLeJour`, `poserDuTempsSurLeJour` | `npx tsx scripts/test-poser-un-client-db.ts` (matin, après-midi, journée, sous les deux onglets) ; `npx tsx scripts/test-hivernage-db.ts` : 7 réussis, dont « Le prévoir pose un chantier marqué hivernage, avec son travail » |
| `poserLeClientSurLeJour` : `marque` devient `avec`, la nature facultative | `grep -c "marque?" src/server/repositories/pose-d-un-client.ts` : 0 | `git grep -n "poserLeClientSurLeJour(" -- src scripts` : l'hivernage et sa suite, `trouverEtPoserLeClient` | `npx tsx scripts/test-hivernage-db.ts` : 7 réussis |
| les deux gestes descendus dans le dépôt (`trouverEtPoserLeClient`, `poserDuTempsSurLeJour`) | `grep -c "creerChantier\|planifierChantier" scripts/test-poser-un-client-db.ts` : 0 | `git grep -n "trouverEtPoserLeClient\|poserDuTempsSurLeJour" -- src scripts` : les deux actions, la suite base | `npx tsx scripts/test-poser-un-client-db.ts` : 20 réussis ; trois mutations jouées, chacune rouge sur son cas : sans les travaux (2 échecs), la règle relue après la fiche (1), le client touché repris par son nom (1, « le chantier part chez l'homonyme ») ; `npx tsx scripts/test-salarie-planning-lecture-seule-db.ts` : 0 échec (la garde d'écriture reste dans chaque action) |
| le client touché envoyé par son identifiant | `git grep -n "retenu?.nom" -- src` : 0 ; `getClient` lit sous `withEntreprise` (`src/server/repositories/clients.ts:21`) | `git grep -n "clientId: retenu.id" -- src` : `AjoutDunClient.tsx:455` | `test-poser-un-client-db.ts` : « LE CLIENT TOUCHÉ reçoit le chantier, même devant un homonyme plus récent », le client disparu refusé, le client d'une autre entreprise refusé (RLS) ; `test-bloquer-sans-devis-e2e.ts` : « client CONNU … ne se dédouble pas » |
| `travaux` obligatoire dans les deux actions, leurs types lus sur le dépôt | `git grep -nE "poser(UnClient\|DuTemps)Action\(" -- src scripts` : les deux appels l'envoient | `AjoutDunClient.tsx:133` et `:448` | `npx tsc --noEmit` : 0 erreur |
| le bloc sorti d'« Autre chose » (`TravauxAvantLaPose`, `useTravauxAvantLaPose`) | `git grep -nw "TravauxAFaire" -- src` : l'homonyme évité ; la copie comparée à l'original, ligne à ligne, noms rendus : identique | `grep -n "TravauxAvantLaPose repere" src/app/planning/AjoutDunClient.tsx` : « Autre chose » (`:113`), « Un client » (`:598`) ; `git grep -n "<AjoutAuJour" -- src` : 2 montages | `npm run test:e2e -- --seulement "bloquer-sans-devis,deplacer-sur-le-calendrier,devis-expire,test-planning-e2e,planning-memoire,poser-a-sa-place,poser-une-date"` : 7/7 suites réussies (`bloquer-sans-devis` 9 cas, dont « facturé ailleurs EN ENTIER », les repères `temps-` inchangés ; `planning` 47 ; `planning-memoire` 11) ; l'écran regardé sur l'iPhone 13 (`/planning`, données de démonstration) : à l'ouverture, pas de bloc ; M. Faucher choisi, « Travaux à faire » avec deux travaux, le champ et le « + », puis « Durée du chantier » ; un nouveau client, la fiche puis le bloc, les travaux gardés ; même chose sur la liste des jours. Le seul signalement de l'écran de développement est l'avertissement `eval()` de React sous la CSP, déjà là sur `/login`, propre au mode développement |
| le bloc visible sous « Un client » seulement quand le geste crée le chantier | `grep -n "inconnu ? fiche" src/app/planning/AjoutDunClient.tsx` : la même règle que la fiche d'un nouveau client | `CasesDuMoment`, `PiedDAjout` dessous, inchangés | `test-bloquer-sans-devis-e2e.ts` : bloc absent à l'ouverture, présent sous un inconnu qui pose son travail, et « des travaux écrits puis cachés par la recherche ne partent pas » ; la mutation (l'écran n'envoie plus les travaux d'un nouveau client, et envoie ceux qu'il cache) rougit ces deux cas : « le travail écrit sous la fiche d'un nouveau client n'est pas sur sa fiche d'intervention », « un travail que l'écran ne montrait plus est parti » |
| `creerChantier` : le commentaire de `travauxALaMain` | `git grep -n "travauxALaMain:" -- src/server/repositories/pose-d-un-client.ts src/app` : les gestes qui le passent, que le commentaire nomme | `creerChantier` | pas vérifié : un commentaire ne se joue pas ; relu contre ces appels |
| la fiche d'aide « Poser directement un client », la preuve de « facturé ailleurs » | `grep -n "temps-ajouter-travail" src/lib/fiches-mode-emploi/*.ts` : plus rien | `scripts/test-mode-emploi.ts` les prouve contre le code | `npx tsx scripts/test-mode-emploi.ts` : 39 réussis |
| l'exception de forme du « + » | `grep -n "ajouter-travail" scripts/test-boutons-arrondis.ts` : une seule | `scripts/test-boutons-arrondis.ts` | rouge d'abord (« AjoutDunClient.tsx:216, rayon 9 px »), puis `npx tsx scripts/test-boutons-arrondis.ts` : 0 échec |
| les gardes de forme | `npx tsx scripts/test-pas-de-doublon.ts` : aucun doublon neuf ; `npx tsx scripts/test-pas-de-pansement.ts` : aucun marqueur | `npm run niveau` : 42 écrans | les 15 : code 0, aucun échec (`test-pas-de-doublon` : aucun doublon neuf ; `test-mode-emploi` : 39 ; `test-chartes-lisibles` : 17) ; `npx tsx scripts/test-aucun-tiret.ts` : vert ; `npx tsc --noEmit` : 0 erreur |
| `ARCHITECTURE.md` (§323 et §561 corrigés, §771 ajouté), `TODO.md` | `grep -c "test-poser-un-client-db.ts\` (9 cas)" ARCHITECTURE.md` : 0 | `node scripts/verifier-memoire.mjs` les relit | `node scripts/verifier-memoire.mjs` : cohérente (8 fichiers) |
| la batterie entière (niveau 3, `npm run verifier:avant-livraison`) | `npm run niveau` : niveau 3 | `npm run niveau` : 42 écrans | pas vérifié : elle attend ton « oui » (`CLAUDE.md` §5) |

## La revue indépendante

Jouée par le skill `revue-des-oublis` sur le premier commit du lot (`3bba1f4`) : douze trouvailles, chacune relue dans le code.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| le même calcul ailleurs : `git grep -n 'quand === "journee" ? 2 : 1' -- src scripts` | `poserDuTempsAction` réécrivait la pose de `poserLeClientSurLeJour` | corrigé : `poserUnChantierNeuf` (`src/server/repositories/pose-d-un-client.ts:30`) ; la commande rend 1 |
| les suites base du code touché : `git grep -n "poserDuTemps" -- scripts` | « Autre chose » n'avait aucun test en base | corrigé : `poserDuTempsSurLeJour` et trois cas (`scripts/test-poser-un-client-db.ts`) ; `npx tsx scripts/test-poser-un-client-db.ts` : 20 réussis |
| le client qui reçoit le chantier : l'envoi de l'écran, `src/lib/rapprochement-client.ts:191` | le client touché partait par son nom ; entre homonymes, le plus récent le recevait | corrigé : `clientId` (`src/app/planning/AjoutDunClient.tsx:455`, `src/server/repositories/pose-d-un-client.ts:115`) ; trois cas base ; la mutation (l'identifiant ignoré) rougit « le chantier part chez l'homonyme » |
| les autres suites qui appellent la pose : `git grep -n "poserLeClientSurLeJour(" -- scripts` | `scripts/test-hivernage-db.ts:147` appelle la pose sans passer par l'action | écarté : la suite appelle en une ligne la fonction unique de l'action (`src/app/clients/[id]/actions-hivernage.ts:126`), sans rien recopier ; voir « fait autrement » |
| les suites qui ouvrent « Ajouter » : `grep -rlE 'data-atlas="ajouter"\|data-qui' scripts/*e2e*.ts` | `test-devis-expire-e2e` et `test-poser-a-sa-place-e2e` non jouées : l'inventaire les manquait | corrigé : la commande de l'inventaire les prend (7 suites), toutes jouées : `npm run test:e2e -- --seulement "bloquer-sans-devis,deplacer-sur-le-calendrier,devis-expire,test-planning-e2e,planning-memoire,poser-a-sa-place,poser-une-date"` : 7/7 réussies |
| les montages de l'écran : `git grep -n "<AjoutAuJour" -- src` | le montage de la liste des jours (`src/app/planning/PlanningClient.tsx:2199`) ni joué ni regardé | corrigé : regardé sur l'iPhone 13, le « + » d'un jour de la liste : M. Faucher choisi, « Travaux à faire », deux travaux écrits, puis « Durée du chantier » ; lu : `src/app/planning/PlanningClient.tsx:2199` et `src/app/planning/CarteDuJour.tsx:1049` montent `AjoutAuJour` avec les mêmes propriétés |
| les règles de l'écran sans test : `scripts/test-bloquer-sans-devis-e2e.ts` | aucun travail écrit sous un NOUVEAU client ; « ce qui est caché ne part pas » sans cas | corrigé : deux cas dans `test-bloquer-sans-devis-e2e.ts` ; la mutation (l'écran n'envoie plus les travaux d'un nouveau client, et envoie ceux qu'il cache) rougit ces deux cas : « le travail écrit sous la fiche d'un nouveau client n'est pas sur sa fiche d'intervention », « un travail que l'écran ne montrait plus est parti » |
| la demande, phrase par phrase : `src/app/planning/AjoutDunClient.tsx:401` | un chantier « en attente » touché n'a pas le bloc, par un choix de la session | à toi : « Ce qui reste ouvert », et `TODO.md` ; lu : `src/server/repositories/devis.ts:1435` (ses travaux se complètent sur sa fiche, une fois posé) |
| la mémoire du code : `src/server/repositories/chantiers.ts:282` | le commentaire de `travauxALaMain` disait l'hivernage seul | corrigé : il nomme les trois gestes, relus par `grep -rn "travauxALaMain:" src/server/repositories/pose-d-un-client.ts src/app` |
| la mémoire du dépôt : `grep -n "test-poser-un-client-db" ARCHITECTURE.md` | §323 comptait 9 cas ; §561 décrivait encore « Autre chose » à part | corrigé : §323 (20 et 9 cas), §561, et §771 ajouté ; `node scripts/verifier-memoire.mjs` : cohérente (8 fichiers) |
| `TODO.md` et la page : `ls docs/lot-travaux-dans-un-client.*` | la tâche ouverte absente de `TODO.md`, la page absente | corrigé : l'entrée de `TODO.md` ; la page faite par `node scripts/md-en-page.mjs docs/lot-travaux-dans-un-client.md` |
| les listes du document : `docs/lot-travaux-dans-un-client.md`, « Ce que chaque modification peut casser ailleurs » | les gardes et les suites jouées nommées sans commande | corrigé : `docs/lot-travaux-dans-un-client.md`, « Les inventaires », porte la boucle des 15 gardes et la commande des 7 suites |
| ce qu'elle n'a pas pu vérifier | les deux suites oubliées ; les chiffres annoncés ; si `test-pas-de-doublon` voit le doublon de pose ; la page | les suites jouées (7/7) ; les suites base rejouées par la session après chaque correction (`npx tsx scripts/test-poser-un-client-db.ts` : 20) ; `scripts/test-pas-de-doublon.ts` compare les noms exportés, pas un calcul recopié : le doublon de pose ne l'aurait pas fait rougir, il a été trouvé par la lecture ; la page faite |

## La mesure

- trouvé par la revue : 11
- trouvé par le patron après livraison : 0

Une faute de la session pendant le lot : des suites base lancées pendant les suites navigateur, sur la même base, l'ont vidée, et six suites navigateur sont tombées sur « le compte de démonstration est absent » (`CLAUDE.md` §5 l'interdit). Rejouées seules ensuite : 7/7.

## Ce qui reste ouvert

| | Qui tranche |
|---|---|
| la batterie entière, puis la poussée sur `main` (ton espace ne suit que `main`) | toi : ton « oui » |
| un chantier « en attente d'un jour » touché sous « Un client » n'a pas le bloc : le lui ajouter (ses travaux s'ajouteraient à ceux de sa fiche, sauf s'ils viennent d'un devis), ou le laisser | toi |
| essayer sur ton téléphone : « Un client », choisir un client, deux travaux, « Poser », puis ouvrir sa fiche d'intervention | toi, une fois sur `main` |
