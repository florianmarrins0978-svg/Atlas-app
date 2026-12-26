# « Travaux à faire » dans « Un client », comme dans « Autre chose »

26 décembre 2026. Ta capture de « Poser » sur Juju, onglet « Un client » : on ne pouvait pas y écrire les travaux à faire.

## Le verdict

| | Verdict | Ce que la correction a supprimé | Fichier |
|---|---|---|---|
| Écrire les travaux à faire sous « Un client » | **Fait** : le bloc d'« Autre chose » (liste, champ « Ajouter un travail », le « + », la croix pour retirer) apparaît sous le client choisi, et sous la fiche d'un nouveau client. Les travaux arrivent sur la fiche d'intervention du chantier posé, où « Ajouter un travail » les complète ensuite | le bloc écrit dans « Autre chose » seul (son état, son geste `ajouterLeTravail`, son dessin) : il est sorti tel quel dans `TravauxAvantLaPose`, que les deux onglets montent ; la copie est vérifiée identique ligne à ligne | `src/app/planning/AjoutDunClient.tsx` |
| Une seule règle pour les travaux écrits avant de poser | **À la racine** : `travauxDeLaSaisie`, à côté de `refusDuTravail`, relit la liste pour les deux onglets | la boucle de validation écrite dans `poserDuTempsAction` ; les deux `?? []` sur une liste que l'écran envoie toujours | `src/lib/taches-du-devis.ts`, `src/app/planning/actions.ts` |
| Un travail refusé ne crée pas de fiche client | **Tenu** : la règle passe AVANT `trouverOuCreerClient` | rien n'avait à partir : le cas n'existait pas avant | `src/server/repositories/pose-d-un-client.ts` |
| Des tests en base qui éprouvent le vrai geste | **À la racine** : le geste « Un client » entier vit maintenant dans le dépôt (`trouverEtPoserLeClient`), que l'action et la suite base appellent toutes deux | la copie de la suite des appels que `test-poser-un-client-db.ts` écrivait à la main, sans le nom du chantier (`nomDuChantier`) ni l'agenda : elle éprouvait un geste qui n'était plus celui de l'écran ; le corps de `poserUnClientAction` (recherche de la fiche, refus du nom) | `src/server/repositories/pose-d-un-client.ts`, `scripts/test-poser-un-client-db.ts` |
| La fiche d'aide « Poser directement un client » | **Mise à jour** : elle dit « Travaux à faire », et sa preuve vise le bloc | la preuve `data-atlas="temps-ajouter-travail"` d'une autre fiche, devenue fausse quand le repère s'est composé | `src/lib/fiches-mode-emploi/planning.ts` |

## Ce qui a été fait autrement, et pourquoi

| | |
|---|---|
| **pas de planche** | `CLAUDE.md` §3 bis veut une maquette avant le code. Ici le bloc existe déjà sous « Autre chose », tu l'as désigné (« comme il y a dans autre chose »), et il est repris sans changer un trait ; puis ton second message demandait le code et des tests en base. La place choisie est la seule qui reprenne « Autre chose » : sous les champs du client, au-dessus de « Durée du chantier ». Si tu la veux ailleurs, c'est une ligne |
| **pas sous un chantier « en attente d'un jour »** | il existe déjà, avec sa fiche : ses travaux sont ceux de son devis (qui les remplace dès qu'il part) ou ceux écrits sur sa fiche, que « Ajouter un travail » complète une fois posé (`ajouterTravailALaMain`, `src/server/repositories/devis.ts:1435`). Les réécrire ici aurait fait une seconde liste. Le bloc n'apparaît que lorsque le geste crée le chantier : un client reconnu, ou un nouveau dont la fiche s'ouvre |
| **ce qui n'est pas à l'écran ne part pas** | même règle que les cases de la fiche d'un nouveau client : pendant que la recherche tourne, le bloc s'efface et ses travaux ne partent pas ; ils restent écrits, et reviennent avec le client choisi |
| **le composant ne s'appelle pas `TravauxAFaire`** | ce nom est déjà celui du bandeau de la fiche d'intervention (`src/app/planning/TravauxAFaire.tsx:134`) : deux choses différentes sous un même nom. Il s'appelle `TravauxAvantLaPose` |
| **les repères des suites** | « Autre chose » garde les siens (`temps-travail`, `temps-ajouter-travail`, `temps-travail-ecrit`) ; « Un client » a les mêmes, préfixés `client-`. L'exception de forme du « + » (9 px, collé au champ) suit le même bouton (`scripts/test-boutons-arrondis.ts`) |

## La demande

> il faut pouvoir rajouter travaux à faire comme il y a dans autre chose.

Puis, pendant le lot :

> Je veux pas de rustine pas de doublon tout corriger à la racine, des test en base pour être sûr que ça ne casse rien ailleurs et que tout fonctionne correctement

## Les inventaires

| Liste | Commande | Nombre |
|---|---|---|
| fichiers de code du lot | `git diff --name-only origin/main -- src scripts` | 8 |
| écrans atteints | `npm run niveau` (ligne « Écrans atteints ») | 42 ; niveau 3, par `src/lib/taches-du-devis.ts` (104 points d'entrée) |
| qui pose un client sur un jour (`poserLeClientSurLeJour`) | `git grep -n "poserLeClientSurLeJour(" -- src scripts` (hors définition) | 3 : `actions-hivernage.ts:126`, `test-hivernage-db.ts:147`, `trouverEtPoserLeClient` |
| qui appelle les deux actions de « Poser » | `git grep -nE "poser(UnClient\|DuTemps)Action\(" -- src scripts` (hors définition) | 2, tous deux dans `AjoutDunClient.tsx` |
| où la règle d'un travail est lue | `git grep -n "refusDuTravail(" -- src` | 4 : sa définition, `travauxDeLaSaisie`, le « + » de l'écran, `ajouterTravailALaMain` |
| boucles qui relisent une liste de travaux saisis | `git grep -n "refusDuTravail(brut" -- src` | 1 (2 avant le lot : `poserDuTempsAction` en avait une à lui) |
| suites qui visent le geste « Poser » | `grep -rlE "poser-le-client\|poser-le-temps\|voie-temps\|voie-client\|temps-travail\|client-travail\|nom-du-client\|quoi-cest" scripts/` | 5 : `test-bloquer-sans-devis-e2e`, `test-deplacer-sur-le-calendrier-e2e`, `test-planning-e2e`, `test-poser-une-date-e2e`, `test-une-seule-recherche` |
| composants de ce nom déjà dans `src/` | `git grep -nw "TravauxAFaire" -- src` (déclarations) | 1, d'où le nom `TravauxAvantLaPose` |
| suites base qui recopiaient le geste de l'action | `grep -n "creerChantier\|planifierChantier" scripts/test-poser-un-client-db.ts` | 0 après le lot (2 avant) |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui l'emploie | Ce qui y a été joué |
|---|---|---|---|
| `travauxDeLaSaisie` (la règle des travaux saisis avant la pose) | `git grep -n "refusDuTravail(brut" -- src` : une seule boucle ; `ajouterTravailALaMain` ajoute un travail à la fois et garde sa lecture | `git grep -n "travauxDeLaSaisie" -- src scripts` : `poserDuTempsAction`, `trouverEtPoserLeClient` | `npx tsx scripts/test-poser-un-client-db.ts` : 14 réussis, dont trois refus (trop long, vide, 101 travaux) ; `npx tsx scripts/test-travaux-a-la-main-db.ts` : 12 réussis |
| `poserLeClientSurLeJour` : `marque` devient `avec`, la nature facultative | `grep -c "marque?" src/server/repositories/pose-d-un-client.ts` : 0 | `git grep -n "poserLeClientSurLeJour(" -- src scripts` : l'hivernage (`actions-hivernage.ts:126`) et sa suite | `npx tsx scripts/test-hivernage-db.ts` : 7 réussis, dont « Le prévoir pose un chantier marqué hivernage, avec son travail » |
| le geste « Un client » descendu dans le dépôt (`trouverEtPoserLeClient`) | `grep -n "creerChantier\|planifierChantier" scripts/test-poser-un-client-db.ts` : 0, la copie de la suite est partie | `git grep -n "trouverEtPoserLeClient" -- src scripts` : `poserUnClientAction`, `test-poser-un-client-db.ts` | `npx tsx scripts/test-poser-un-client-db.ts` : 14 réussis ; deux mutations jouées : sans les travaux, 2 échecs ; la règle relue après la fiche, 1 échec (« un travail refusé… ne crée AUCUNE fiche ») ; `npx tsx scripts/test-salarie-planning-lecture-seule-db.ts` : 0 échec (la garde d'écriture est toujours dans l'action) |
| `travaux` devenu obligatoire dans les deux actions | `git grep -nE "poser(UnClient\|DuTemps)Action\(" -- src scripts` : les deux appels l'envoient | `AjoutDunClient.tsx:133` et `:445` | `npx tsc --noEmit` : 0 erreur ; `npm run test:e2e -- --seulement "bloquer-sans-devis,…"` : les deux onglets posent |
| le bloc sorti d'« Autre chose » (`TravauxAvantLaPose`, `useTravauxAvantLaPose`) | `git grep -nw "TravauxAFaire" -- src` : l'homonyme évité ; la copie comparée à l'original, ligne à ligne, noms rendus : identique | `grep -n "TravauxAvantLaPose repere" src/app/planning/AjoutDunClient.tsx` : « Autre chose » (`:113`), « Un client » (`:587`) | `npm run test:e2e -- --seulement "bloquer-sans-devis,poser-une-date,planning-e2e,deplacer-sur-le-calendrier"` : 6/6 suites, dont « facturé ailleurs EN ENTIER » (les repères `temps-` inchangés) et « client CONNU … porte ses travaux à faire » ; mutation jouée (l'écran n'envoie plus les travaux) : ce cas rougit, « les travaux à faire de « Un client » ne sont pas sur la fiche d'intervention » |
| le bloc visible sous « Un client » seulement quand le geste crée le chantier | `grep -n "inconnu ? fiche" src/app/planning/AjoutDunClient.tsx` : la même règle que la fiche d'un nouveau client | `CasesDuMoment`, `PiedDAjout` dessous, inchangés | `test-bloquer-sans-devis-e2e.ts` : bloc absent à l'ouverture, présent sous un inconnu ; l'écran vu sur l'iPhone 13 (`/planning`, client choisi, puis nouveau client, travaux gardés) |
| la fiche d'aide « Poser directement un client », la preuve de « facturé ailleurs » | `grep -n "temps-ajouter-travail" src/lib/fiches-mode-emploi/*.ts` : plus rien | `scripts/test-mode-emploi.ts` les prouve contre le code | `npx tsx scripts/test-mode-emploi.ts` : 39 réussis |
| l'exception de forme du « + » | `grep -n "ajouter-travail" scripts/test-boutons-arrondis.ts` : une seule | `scripts/test-boutons-arrondis.ts` | rouge d'abord (« AjoutDunClient.tsx:216, rayon 9 px »), puis `npx tsx scripts/test-boutons-arrondis.ts` : 0 échec |
| les gardes de forme | `npx tsx scripts/test-pas-de-doublon.ts` : aucun doublon neuf | `npm run niveau` : 42 écrans | `test-pas-de-doublon`, `test-pas-de-code-mort`, `test-couches`, `test-pas-de-pansement`, `test-boutons-pleins`, `test-une-seule-recherche`, `test-chartes-lisibles`, `test-aucune-fleche`, `test-nom-cause`, `test-toujours-un-retour`, `test-actions-serveur-sans-export-de-type`, `test-chiffre-dans-la-case` : 0 échec ; `node scripts/garde-tirets.mjs` : 0 |
| la batterie entière (niveau 3, `npm run verifier:avant-livraison`) | `npm run niveau` : niveau 3 | `npm run niveau` : 42 écrans | pas vérifié : elle attend ton « oui » (`CLAUDE.md` §5) |

## La revue indépendante

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| à remplir après la revue (`revue-des-oublis`) | … | … |
| ce qu'elle n'a pas pu vérifier | … | … |

## La mesure

- trouvé par la revue : N
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert

| | Qui tranche |
|---|---|
| la batterie entière, puis la poussée sur `main` (ton espace ne suit que `main`) | toi : ton « oui » |
| essayer sur ton téléphone : « Un client », choisir un client, deux travaux, « Poser », puis ouvrir sa fiche d'intervention | toi, une fois sur `main` |
