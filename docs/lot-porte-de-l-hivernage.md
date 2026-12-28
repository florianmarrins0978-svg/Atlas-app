# La porte de son hivernage, sous son téléphone (« la B »)

26 et 27 décembre 2026, sur la branche `claude/laughing-gauss-tl77wv`, à la suite du lot du devis accepté (`docs/lot-hivernage-devis-accepte.md`). Une seule batterie pour les deux. `main` y est fusionné (commit `541c5c743`).

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| une porte plus simple, plus visible : « la B » | **faite** : sur chaque fiche, sous son téléphone, « Ajouter son hivernage ». Touchée, elle ouvre « Vous faites son hivernage ? » ; retouchée, elle la referme | `src/app/clients/[id]/page.tsx` (la ligne), `src/app/clients/[id]/ArrosageDuClient.tsx` (`LigneDeLHivernage`, la carte), `porteDeLHivernage` (`src/lib/hivernage.ts`). Vue à l'écran, fermée puis ouverte, dans la charte par défaut et dans « nuit » |
| son « Oui » note l'arrosage et l'hivernage | **fait, à la racine** : une seule règle pure dit ce que ses réponses écrivent, sur la fiche comme dans ses coordonnées | `ceQueSesReponsesEcrivent` (`src/lib/hivernage.ts`), pesée dans la transaction de l'écriture par `sesReponsesPesees` (`src/server/repositories/hivernage.ts`), seul chemin de `repondreSurLArrosage` et de `mettreAJourClient` |
| après « Oui », la ligne dit « Vous faites son hivernage », en toute saison ; en saison, la carte « Arrosage à hiverner » et la goutte dans Vos clients | **fait** | `porteDeLHivernage` ; `aHiverner` inchangé ; la suite navigateur neuve, à la date du jour |
| par la même ligne, « Non » le retire | **fait** : l'hivernage passe à non, l'arrosage reste | `ceQueSesReponsesEcrivent` ; cas base et navigateur |
| son « Non » quand rien ne dit son arrosage : « Rien n'est noté », comme sur sa planche | **fait** : rien ne s'écrit, pas même le jour de la modification, et un devis accepté plus tard le lui propose encore | idem ; la première version notait ce « Non », la revue l'a relevé (trouvaille 1) |
| pas de rustine, pas de doublon, la racine | **tenu** : voir « Ce que la correction a supprimé » ; gardes vertes | `test-pas-de-doublon`, `test-pas-de-pansement`, `test-pas-de-code-mort`, `test-couches`, `garde-doublons` |
| des tests réels en base | **faits** : 7 cas de la porte dans `test-hivernage-db.ts`, sous `atlas_app` (la RLS traversée comme chez lui), 23 cas en tout ; deux suites navigateur qui lisent la base à chaque geste | `scripts/test-hivernage-db.ts`, `scripts/test-porte-de-l-hivernage-e2e.ts`, `scripts/test-hivernage-devis-accepte-e2e.ts` |

## Ce que la correction a supprimé

| Supprimé | Remplacé par |
|---|---|
| `saReponseSurLArrosage` et `saReponseSurLHivernage`, deux écritures dans `src/server` | `ceQueSesReponsesEcrivent`, une règle pure dans `src/lib`, éprouvée par `test-hivernage.ts` |
| l'ordre de deux décompositions dans `mettreAJourClient`, qui portait seul la règle « l'arrosage décoché garde le dernier mot » : intervertir deux lignes la changeait sans rien dire | la même règle, écrite et éprouvée (`ceQueSesReponsesEcrivent`, cas « l'arrosage décoché du même geste ») |
| un « Non » noté sur un client dont rien ne disait l'arrosage, à l'inverse de sa planche | « Rien n'est noté », et le cas de la suite base qui affirmait l'inverse (M. Brun) réécrit |
| la phrase « Il a un arrosage automatique. » affirmée par la carte quel que soit ce que la base sait | `arrosageSu`, décidé par `src/lib/hivernage.ts` |
| la carte montée seulement quand la fiche avait quelque chose à dire | la carte toujours montée : ce que la fiche dit, ou la question quand la porte est ouverte |
| la ligne de la porte dans le paragraphe des coordonnées, qui faisait rougir `test-fiche-client-e2e` | la ligne après ce paragraphe, au même endroit à l'œil |
| la copie du dessin de la goutte qu'il aurait fallu écrire dans la fiche | `DESSIN_GOUTTE`, exporté par `Goutte.tsx` |
| quatre calculs de la goutte dans `test-hivernage-db.ts` (`goutte`, `goutteLe`, et deux copies venues du lot du devis accepté) | un seul, `goutteLe` |
| le contrôle de place par `nextElementSibling`, qui fixait la structure de la page | la place mesurée à l'œil (sous le téléphone, au même bord), et hors du paragraphe des coordonnées |
| le bloc « UNE PORTE POUR SON HIVERNAGE : À LUI DE CHOISIR » de `TODO.md` (venu de `main`) | sa réponse, dans le bloc du lot et dans `docs/lot-planche-porte-de-l-hivernage.md` |

## Ce qui a été fait autrement, ou refusé

| | Pourquoi | Qui tranche |
|---|---|---|
| **son « Oui » à la question que la fiche pose d'elle-même** (« Il a un arrosage automatique. Vous faites son hivernage ? ») dit aussi l'arrosage | un seul chemin pour la même question. Conséquence : après son « Oui », annuler l'acceptation du devis ne retire plus l'arrosage, qui est devenu sa réponse | lui, s'il voulait l'inverse |
| la ligne paraît **pour tous ses clients**, même sans téléphone ni adresse | la planche la montrait sous un téléphone ; un client sans numéro a aussi un jardin | — |
| la ligne paraît **chez tout artisan** | aucun réglage ne dit le métier ; le module des outils de paysage est un abonnement, vide pendant l'essai : s'en servir cacherait la porte à un paysagiste qui essaie l'appli (trouvaille 2) | lui : la borner demande un réglage neuf |
| quand la fiche montre déjà une carte (une question, « Arrosage à hiverner », « Hiverné le… »), ouvrir la porte met sa question à la place, la refermer rend la carte | une seule carte à cette place ; la planche ne montrait qu'un client sans carte | — |
| les deux cases de « Modifier ses coordonnées » **restent** | il ne l'a pas demandé ; elles écrivent par la même règle que la fiche | lui |

## La demande

> La B Attention, vérifie bien qu'il n'y ait pas de rustine, pas de doublon et que tout est corrigé à la racine. Et je veux des tests réels en base pour vérifier que tout fonctionne.

Et sa demande d'origine, du même jour :

> Je trouve que la manière d'ajouter un hivernage à un client est un peu compliquée. Il faut savoir qu'il faut cliquer sur modifier les coordonnées pour ensuite ajouter le contrat d'hivernage. Est-ce qu'on peut pas faire une porte plus simple, plus visible?

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot (code, suites, mode d'emploi) | `git show --name-only --format= 176dca9ac 6e03a5236` | 14, dont `ARCHITECTURE.md` |
| fichiers repris à la fusion de `main` | `git diff --name-only origin/main 541c5c743 -- CHANGELOG.md TODO.md appli/essais.html ARCHITECTURE.md docs/lot-hivernage-devis-accepte.* docs/lot-planche-porte-de-l-hivernage.*` | 8 ; plus ce document et sa page |
| écrans directement touchés | `git show --name-only --format= 176dca9ac -- src/app` | 1 : `/clients/[id]` (`page.tsx`, `ArrosageDuClient.tsx`) ; ses coordonnées par `mettreAJourClient` ; Vos clients et le planning par `Goutte.tsx` |
| qui appelle la règle des réponses | `git grep -n "repondreSurLArrosage(\|sesReponsesPesees(\|ceQueSesReponsesEcrivent(" -- src` | 2 chemins : la fiche (`actions-hivernage.ts:47`, puis `repondreSurLArrosage`) et ses coordonnées (`clients.ts:352`) ; une seule règle |
| ce qui écrit `hivernage_par_nous` | `git grep -n "hivernageParNous" -- src/server` et `git grep -n "hivernage_par_nous" -- src 'drizzle/*.sql'` | 0 écriture à côté de la règle : 4 lignes dans `src/server` (le schéma, `schema.ts:1066` ; la lecture `SES_REPONSES`, `hivernage.ts:50` ; le type et la pesée de `mettreAJourClient`, `clients.ts:340` et `:348`) ; en SQL, la seule migration 0171 |
| écrans qui envoient l'hivernage | `git grep -n "hivernageParNous" -- src/app` | 1 : ses coordonnées (`SesCoordonnees.tsx`, `actions.ts`) |
| qui lit la règle de l'arrosage | `git grep -n -E "sonArrosage\(\|aHiverner\(\|ceQueLaFicheDit\(\|porteDeLHivernage\(\|ceQueSesReponsesEcrivent\(" -- src` | 5 hors de `src/lib/hivernage.ts` : les coordonnées, la fiche (deux), Vos clients, l'écriture ; plus un homonyme sans rapport, `src/lib/urssaf/branchement.ts:165` |
| appelants de `mettreAJourClient` | `git grep -n "mettreAJourClient(" -- src` | 7 appelants ; un seul envoie l'arrosage ou l'hivernage, et seul lui paie la lecture qui les pèse |
| copies du dessin de la goutte | `git grep -n "M12 3.5s6 6.6 6 11" -- src` | 1 : `DESSIN_GOUTTE`, `src/components/atlas/Goutte.tsx:9` |
| suites navigateur qui ouvrent ces écrans | `git grep -l -E 'BASE\}/clients\|/clients/\$\{' -- 'scripts/*-e2e.ts'` | 26, dont 4 de la comptable (`/comptable/clients/`, un autre écran) écartées : 22 jouées |
| suites qui y passent autrement, reprises du lot du devis accepté | `ls scripts/test-{coordonnees-depuis-accueil,fiche-client-un-seul-visage,poser-a-sa-place,le-client-s-est-trompe,client-page-vieillie,fiche-client-gardee-au-retour}-e2e.ts` | 6 (la fiche par un clic, l'accueil ou un écran voisin) : 28 jouées en tout |
| numéros de migration | `git ls-tree --name-only origin/main drizzle/` et les 30 branches les plus récentes | 0259 en tête de `main` ; 0261 sur `claude/sweet-lovelace-9xujbo` ; 0269 n'est qu'ici |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| la règle des réponses (`ceQueSesReponsesEcrivent`), et son « Non » qui ne note rien | `git grep -n "hivernageParNous" -- src/server` : plus aucune écriture à côté | `git grep -n "repondreSurLArrosage(\|sesReponsesPesees(" -- src` : la fiche et ses coordonnées | `npx tsx scripts/test-hivernage.ts` : vert, 10 cas neufs ; ses deux mutations (le « Non » toujours noté, le « Oui » sans l'arrosage) font rougir 1 puis 2 cas |
| la lecture qui la pèse, dans la transaction (`sesReponsesPesees`) | `git grep -n "lireLesPiecesQuiParlent(" -- src` : la fiche, Vos clients et l'écriture lisent les mêmes pièces | `git grep -n "sesReponsesPesees(" -- src` : 2 | `npx tsx scripts/test-hivernage-db.ts` : 23 sur 23 sous `atlas_app`, sur le code fusionné ; avec le « Non » toujours noté, 1 rouge, le cas de M. Brun (« Rien n'est noté », disait sa planche) |
| ses coordonnées par la même règle | `git grep -n "=== depart\." -- 'src/app/clients/[id]/coordonnees'` : les deux cases, envoyées seulement touchées | `git grep -n "mettreAJourClient(" -- src` : 7 appelants | le cas base « dans ses coordonnées… » ; le cas navigateur neuf « dans ses coordonnées, cocher son hivernage sous l'arrosage du devis note les deux » (`npm run test:e2e -- --seulement "hivernage-devis-accepte"`) |
| la ligne hors du paragraphe des coordonnées, et l'état partagé (`AvecLaPorteDeLHivernage`) | `git grep -n "createContext" -- 'src/app/clients'` : 2, celui de la porte et celui de la recherche de `ListeClients.tsx`, sans rapport | `git grep -l -E 'BASE\}/clients\|/clients/\$\{' -- 'scripts/*-e2e.ts'` | `npm run test:e2e -- --seulement "…"`, les 28, sur le code fusionné : 27 sur 28, 216 cas verts et 1 rouge, « un nom de la liste ouvre sa fiche » (`test-fiche-client-e2e`), le rouge intermittent connu, qui rougit aussi sur `main` propre (`TODO.md`). Rejouée seule trois fois : verte trois fois |
| le dessin de la goutte partagé (`DESSIN_GOUTTE`) | `git grep -n "M12 3.5s6 6.6 6 11" -- src` : 1 | `git grep -n "DESSIN_GOUTTE" -- src` : la goutte et la fiche | `npx tsx scripts/test-chartes-lisibles.ts` : 17 sur 17 ; `npm run voir -- /planning` et `npm run voir -- /clients` : les deux écrans se dessinent |
| le mode d'emploi (`paysage.ts`) et sa phrase à lui | `npx tsx scripts/engendrer-questions-reponses.ts` : la liste de l'assistant, engendrée de nouveau, dit la porte | `npx tsx scripts/test-mode-emploi.ts` | `npx tsx scripts/test-mode-emploi.ts` : 39 sur 39 ; « comment ajouter un hivernage à un client » rendait la liste des clients à hiverner (rouge), elle rend la fiche |
| la suite navigateur neuve | `grep -c 'h1", { hasText' scripts/test-porte-de-l-hivernage-e2e.ts` : 0, la fiche se vise par le lien de ses coordonnées (§5 bis) | `git grep -l "test-porte-de-l-hivernage" -- scripts package.json` : 0 ; le moteur la prend par son nom en `-e2e.ts` | `npm run test:e2e -- --seulement "porte-de-l-hivernage"` : 8 sur 8 |
| la fusion de `main` | `git diff --name-only 6e03a5236 541c5c743 -- <les 14 fichiers du lot>` : la fusion n'en a changé qu'un, `ARCHITECTURE.md` (la renumérotation) | `npx tsc --noEmit` | `npx tsc --noEmit` à 0, les gardes et les 28 suites rejouées après la fusion ; `npm run niveau` : niveau 3 (la migration 0269 du lot du devis accepté), 32 fichiers depuis `main` pour les deux lots |

Et partout, sur le code fusionné : `npx tsc --noEmit` à 0, ESLint à 0 sur les fichiers touchés, `test-pas-de-doublon`, `test-pas-de-pansement`, `test-pas-de-code-mort`, `test-couches`, `test-ecritures-declarees`, `test-chartes-lisibles` (17), `test-nom-cause`, `test-aucune-fleche`, `test-toujours-un-retour` (555 écrans), `test-une-seule-recherche`, `test-chiffre-dans-la-case`, `test-todo-sans-titre-menteur`, `garde-doublons`, `verifier-memoire.mjs` : verts.

**Ce qui a été regardé à l'écran** : la fiche de M. Faucher, porte fermée puis ouverte, dans la charte par défaut et dans « nuit » (captures dans `/tmp/atlas-vu`) : la ligne est sous le téléphone, la carte bleue s'ouvre sous la plage, et elle se lit dans les deux chartes. `/clients` et `/planning` se dessinent. **Pas regardé à l'œil** : l'état après « Oui » en saison et le client sans téléphone, que la suite navigateur tient ; les cinq autres chartes, que `test-chartes-lisibles` tient. L'avertissement « 1 Issue » est celui de `eval()` en mode développement, présent sur tous les écrans : sans rapport.

**Rouges d'abord.** Avant le code : `test-hivernage.ts`, 8 échecs ; `test-hivernage-db.ts`, 9 échecs (le cas de l'autre entreprise était déjà vert : la RLS tenait avant). Pendant le lot : `test-fiche-client-e2e` a rougi sur « l'adresse et le téléphone tiennent sur deux lignes », la ligne étant entrée dans le paragraphe des coordonnées : corrigé dans la page, la suite n'a pas été touchée. `test-mode-emploi.ts` a rougi sur sa phrase avant le mot « ajouter ». **Et chaque contrôle neuf vu rouge sur l'état dégradé**, puis le fichier rendu (`git diff --stat` vide) : la ligne remise dans le paragraphe des coordonnées fait rougir `test-fiche-client-e2e` (« le téléphone n'est pas seul sur sa ligne ») et quatre cas de la porte, dont la place (« la ligne est entrée dans le paragraphe de ses coordonnées ») ; le « Non » toujours noté fait rougir 1 cas pur et 1 cas en base ; le « Oui » sans l'arrosage fait rougir 2 cas purs.

## La revue indépendante

Le skill `revue-des-oublis`, une fois, sur le diff avant ce document. Quinze trouvailles, toutes relues dans le code : quatorze corrigées, une écartée du code et posée à lui.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| `git show origin/main:appli/scripts/porte-de-l-hivernage/composer.mjs \| grep -n "Rien n"` | 1. sa planche dit « Rien n'est noté » pour son « Non », le code le notait ; un devis accepté plus tard ne l'aurait plus proposé | **vraie** : la planche est suivie (`ceQueSesReponsesEcrivent`) ; cas pur, cas base (M. Brun, réécrit) et cas navigateur neufs |
| `git grep -n -i "metier" -- src/server/db/schema.ts` | 2. la ligne paraît chez tout artisan, sans réglage | **vraie, écartée du code** : aucun réglage de métier n'existe ; le module des outils de paysage (`src/lib/abonnements.ts:235`, `modulesChoisis`) est vide pendant l'essai. Posée à lui dans `TODO.md` |
| `git status --porcelain` | 3. ni CHANGELOG ni TODO ; le compte des fichiers faux | **vraie** : écrits (`CHANGELOG.md:11`, `TODO.md:5`) ; les comptes refaits par commande, plus haut |
| `git show origin/main:TODO.md \| sed -n 14,20p` ; `git show origin/main:appli/essais.html \| sed -n 75,78p` | 4. sur `main`, la planche, son entrée et son bloc de `TODO.md` disent « rien n'est codé, à lui de choisir » | **vraie** : `main` fusionné, les trois disent sa réponse ; le bloc meurt |
| `sed -n 830p docs/assistant-questions-reponses.md` | 5. la liste de l'assistant décrit encore l'ancienne porte | **vraie** : engendrée de nouveau (`engendrer-questions-reponses.ts`) |
| `sed -n 250,261p src/server/repositories/hivernage.ts` ; `sed -n 352,360p src/server/repositories/clients.ts` | 6. la règle « son Oui dit l'arrosage » vit dans `src/server`, et « l'arrosage décoché garde le dernier mot » dans l'ordre de deux lignes chez l'appelant | **vraie, c'était un pansement** : la règle descend dans `src/lib` (`ceQueSesReponsesEcrivent`), les deux écritures et l'ordre sont retirés |
| `git grep -n "sonArrosage(" -- src` | 7. le commentaire de `sonArrosage` oublie un lecteur | **vraie** : il nomme ses lecteurs, avec la commande qui les sort (`src/lib/hivernage.ts:139`) |
| `sed -n 1,22p src/components/atlas/Goutte.tsx` | 8. le long commentaire de la goutte était passé au-dessus de la constante | **vraie** : la constante a son commentaire à elle, au-dessus (`src/components/atlas/Goutte.tsx:3-9`) ; il dit pourquoi la ligne reprend le dessin sans la pastille ; celui de la goutte reste au-dessus du composant (`:11`) |
| `git grep -l -E 'BASE\}/clients\|/clients/\$\{' -- 'scripts/*-e2e.ts' \| wc -l` | 9. « 7 suites qui y passent autrement » sans commande | **vraie** : la suite neuve, maintenant suivie, est comptée par la commande (26, dont 4 de la comptable : 22) ; les 6 autres sont nommées avec la commande qui les liste (`ls scripts/test-{coordonnees-depuis-accueil,…}-e2e.ts`, plus haut) ; 22 et 6 font les 28 |
| la commande citée, avec et sans `--untracked` (`git grep -n "Mme Lucas" -- scripts/test-porte-de-l-hivernage-e2e.ts`) | 10. deux zéros tirés par `git grep` d'un fichier non suivi : un contrôle qui ne pouvait pas échouer | **vraie** : le fichier est commité, les commandes rejouées (`grep -c` sur le fichier) |
| `npm run niveau` | 11. rien ne dit ce qui a été regardé à l'écran | **vraie** : regardé, en deux chartes (une capture par Playwright, la porte touchée ; `npm run voir -- /clients` et `npm run voir -- /planning`), et ce qui ne l'a pas été est dit plus haut |
| `git grep -n "case-hivernage" -- 'scripts/*e2e*.ts'` | 12. l'effet neuf de ses coordonnées n'est éprouvé que par le dépôt | **vraie** : un cas navigateur coche la case de son hivernage sous l'arrosage du devis, et lit la base (`scripts/test-hivernage-devis-accepte-e2e.ts:212`) |
| `grep -n "listerFichesClients" scripts/test-hivernage-db.ts` | 13. la goutte calculée deux fois dans la suite base | **vraie** : un seul calcul, `goutteLe` (`scripts/test-hivernage-db.ts:241`). **Et le même défaut ailleurs**, trouvé en relisant pour ce document : deux copies de plus, venues du lot du devis accepté (« la liste ne lit pas le titre… », « une facture qui nomme… ») ; elles passent par `goutteLe`, la suite rejouée, 23 sur 23 |
| `grep -n "hivern" scripts/_questions-mode-emploi.ts` | 14. sa phrase « ajouter un hivernage » n'est pas une question exigée | **vraie, et elle rendait la mauvaise fiche** : exigée en premier rang (`test-mode-emploi.ts`), rouge, puis « ajouter » parmi les mots de la fiche |
| `git show origin/main:ARCHITECTURE.md \| grep -n "^## §77"` | 15. `main` avait pris le §771 | **vraie** : `main` garde sa place, les deux paragraphes de l'hivernage deviennent §776 et §777 (`main` a pris aussi le §772, puis les §773 à §775, fusionnés le 27 décembre), chaque renvoi relu |
| ce qu'elle n'a pas pu vérifier | les suites, l'écran, le rang de la fiche dans la recherche, le reste du document de la planche | suites jouées et écran regardé, plus haut ; le rang mesuré (`chercherFiches`) ; le document de la planche relu, sa section « Ce qui reste ouvert » mise à jour |

## La mesure

- trouvé par la revue : 15
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert

| | Qui |
|---|---|
| la batterie (niveau 3, `npm run verifier:avant-livraison`), pour ce lot et celui du devis accepté, puis `main` | lui, son « oui » |
| la ligne chez tout artisan : un réglage de métier pour la borner, ou non | lui |
| les questions du lot du devis accepté : la goutte d'un hivernage jamais demandé, le poids d'une facture, une carte sur l'accueil | lui |
