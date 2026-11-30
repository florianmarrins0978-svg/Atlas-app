# Arrosage : le relais des sessions du 16 au 18 octobre 2026

À lire EN ENTIER, avant toute chose, par la session qui reprend. Tout ce qui
suit est dans le dépôt ; rien ne repose sur la conversation.

## LA TROISIÈME SESSION DU 18 OCTOBRE AU SOIR (20 h 30) : ses réponses, et ce qui reste

| il a dit | ce qui a été fait |
|---|---|
| *« Les deux planches aux couleurs de l'appli avec les boutons comme l'appli, vert et les bords arrondis. Et ensuite, tu peux coder et tu lances pas de batterie. »* Puis : *« 2 oui, si on était sur une nourrice 4 voies faut passer sur une 3 voies »*, *« il faut que tu me changes les pièces de la nourrice pour qu'on ait la clarinette de la gamme du dessous »*, *« 3 oui, mais ne lance aucune batterie »* | **planches** : vert `--atlas-plein`, pilules, polices de l'appli ; un réseau supprimé enlève sa voie (fiche du dessous, voies numérotées par leur réseau). **CODÉ** (`ARCHITECTURE.md` §472) : `retouches.ts` (`blocsRetires`, `blocSupprimer`, `blocRemettre`, `estOtee`), `postes.ts` (`barrees`, `voiesVivantes`, `Groupe.barrees`/`bloc`, nourrice sur la fiche des voies vivantes), `prix-de-la-liste.ts` (prix et total, table vide, aucun prix inventé), `ListeDesPieces.tsx` (barrées, bouton par bloc, prix à droite, total), `NourriceEclatee.tsx` (voies → réseau, nourrice entière grisée), boutons pleins verts. Suites : `test-arrosage-postes.ts` 22 verts, règles 37, hygiène verte, lint et types verts. **Aucune batterie.** **Pas poussé** : son « oui » pour `main` est donné, mais le garde-fou exige le contrôle de niveau 2 qu'il ne veut pas lancer : à lui demander |
| *« Pourquoi je ne vois pas le total s'afficher, même avec 0, et pourquoi je ne vois pas la colonne avec les prix sur la droite dans le plan de l'arrosage ? »* | **fait sur la planche** (commit `3c6ecd2f`), plan et robinet republiés : chaque ligne de la liste porte son prix à droite (quantité × prix d'achat, `PRIX[ref]`), « sans prix » tant qu'aucun devis n'est entré ; sous la liste, « Total indicatif, hors taxes », affiché même à 0,00 €, et « N pièces sans prix sur M, le total ne les compte pas » ; les lignes barrées ne comptent pas. **`PRIX` est vide : aucun prix inventé** ; dans l'outil, il se remplit des devis fournisseurs lus et validés (planche de l'autre session). Pas codé dans `src/` |
| *« Une fois qu'on a rentré le devis dans la catégorie des fournisseurs, que les pièces ont bien leur prix, il faut que lorsque l'outil me donne la liste des pièces, à droite, il y ait le prix, et en dessous un total »* (19 octobre au soir) | **déjà dessiné par l'autre session** : `appli/arrosage-prix-fournisseurs.html`, https://claude.ai/artifact/4perJc9eRHYA3WvVS4bEoQ (prix d'achat à droite de chaque pièce, total indicatif HT, pièces sans prix comptées à part, aucun prix inventé), et `appli/reglages-fournisseurs-partenaires.html`. Rien refait ici ; le lien lui est redonné. **Une fois qu'il la valide** : porter la colonne de prix et le total dans la liste du plan et du plan au robinet (les lignes barrées ne comptent pas), en accord avec la session des fournisseurs |
| *« Pourquoi je peux pas supprimer direct la nourrice et le compteur ? »* puis *« ça va de soi que les modifications que je te demande, il faut également que tu me les fasses sur le plan du robinet »* (19 octobre au soir) | **planche faite, pas codée**, plan et robinet (les deux montages) republiés : « Supprimer le piquage » et « Supprimer la nourrice » en « Modifier ma liste », comme les réseaux. Le piquage barre ses lignes et ses pièces (clés `am:`, la pile du robinet comprise) ; la nourrice barre toutes ses lignes, sa légende, son bac, et chaque pièce du dessin grisée et barrée ; tout sort du message au fournisseur ; « Remettre » annule. Au nez de robinet, pas de nourrice, donc pas de bouton. **Sa règle, écrite dans `.claude/rules/arrosage.md`** : toute modification demandée sur le plan vaut aussi pour le plan au robinet, sans qu'il le redise |
| (19 octobre, 18 h 45, capture de la liste en « Modifier ma liste ») *« Il faut la possibilité de supprimer un réseau complet, et barrer les pièces que je supprime sur les réseaux dans la liste des pièces »* | **planche faite, pas codée** (`CLAUDE.md` §3 bis), plan et robinet republiés : une pièce supprimée sur le plan reste dans la liste de son réseau, barrée de rouge, sous les autres, hors du message au fournisseur (`ligneBarree`, `barrees`) ; en « Modifier ma liste », chaque réseau a « Supprimer le réseau N » en rouge, qui barre son titre et toutes ses pièces dans la liste ET sur le plan (`etat.reseauxRetires`, `ote(cle)` sur les clés `rN:`), puis « Remettre le réseau N ». **Question ouverte** : un réseau supprimé garde sa voie à la nourrice (la fiche ne bouge pas) ; lui demander s'il veut une électrovanne de moins. **Attend son oui** avant `src/` |
| (19 octobre, 12 h 30, captures de la planche) *« Quand je modifie une pièce sur les réseaux ou que je la supprime, elle se met en grisé et barré rouge, c'est très bien. Pour la vue éclatée de la nourrice, je voulais que ça fasse la même chose. »* | **fait**, planches (republiées) et écran : sur le dessin de la nourrice, les pièces sorties d'un numéro se grisent et se barrent de rouge, les changées portent un numéro doré ; les n premières du numéro dans l'ordre du dessin, d'abord les supprimées puis les changées (`etatsDesPoses`, `nourrice-eclatee.ts` ; `etatPose` + `barre` dans les planches). Un cas dans `test-arrosage-postes.ts` (18 verts). Vu sur la planche : deux unions en moins, grisées et barrées, « 2 en moins » dans la légende. Commité sur la branche ; **pas poussé** : attend son accord et le contrôle de niveau 2 |
| *« Oui »* (19 octobre, 1 h 30 : fusionner main, rejouer la rencontre, pousser) | **LIVRÉ SUR `main`** : `origin/main` (15 commits) fusionné dans le lot (conflits sur `CHANGELOG.md`, `HANDOVER.md`, `TODO.md`, les deux côtés gardés, une seule en-tête par date), `verifier-ce-qui-a-bouge` rejoué sur la rencontre (base 459/468, 8 non mesurables, navigateur 3/3), `verifier-rouge-prealable` sur la nouvelle base 8d3c0c1d : le seul rouge, `test-garde-fusion-main`, est rouge pareil sur `main` (outillage Windows). Poussé : `8d3c0c1d..70ef3861 HEAD -> main`. Son espace prendra la version au prochain allumage ; `pages.yml` republie `appli/`. Ce dossier reste sur `lot/catalogue-aquaplus-corrections`, désormais égal à `main` : les sessions qui y travaillent (dessin du plan, fournisseurs) continuent dessus, et leur prochain lot repart de `main` à jour |
| (suite de la batterie, 19 octobre vers 1 h) | les six boutons à 12 px du dessin du plan et de son bouton d'ouverture (`DessinerLePlan.tsx`, `ArrosageClient.tsx`, fichiers de l'autre session, commités) mis en capsule (commit `910e9aed`), `test-boutons-arrondis` vert. `verifier-ce-qui-a-bouge` rejoué deux fois : navigateur tout vert (les trois rouges du devis et de la facture étaient la charge), base 458/468 avec 8 non mesurables et deux rouges, `test-garde-fusion-main` et `test-reception-facture-db`. `verifier-rouge-prealable` : **les deux sont rouges de la même façon sur la base de `main` (5e850cc1)**, « aucune régression nouvelle, la fusion de ce lot est ouverte ». `main` a 15 commits d'avance sur la base du lot, le lot en porte 195. **Attend son accord** pour fusionner `main` dans le lot, rejouer la rencontre, et pousser `git -C C:/Users/Flori/Desktop/atlas-real-app/atlas-app-aquaplus push origin HEAD:main`. `tsconfig.json` est réécrit par chaque construction (`.next-a5`) : `git stash push -- tsconfig.json` avant chaque contrôle |
| *« Dans ce cas-là, tu peux jouer la batterie. »* (19 octobre, 0 h) | **jouée** dans ce dossier, atelier 5 (`ATLAS_ATELIER=5`, `ATLAS_BASE_APP/OWNER` de `.env.batterie` du principal, `ATLAS_BASE_SUPER` sur `postgres:postgres_dev_pw@…/atlas_test`, `BASE_URL=http://127.0.0.1:3005`), Docker rallumé avant : base **454/468** (8 non mesurables), navigateur **180/184** (1 non mesurable), connexion derrière un proxy verte. Six rouges base, trois navigateur. **Du lot, corrigés à la racine** (commit `4bd8e71a`) : `actions.ts` réexportait un type dans un fichier « use server » (retiré) ; l'inventaire de `test-boutons-pleins.ts` gardait l'ancien plan d'`ArrosageClient` (retiré) ; les quatre fiches du mode d'emploi pointaient l'ancien écran (elles pointent `LePlanDuJardin.tsx`, et la ligne du seuil Ø25/Ø32, sa règle du 22 août, est remise sous le piquage) ; `.claude/rules/arrosage.md` était passé en CRLF sous un éditeur (remis en LF, la suite du rappel lit `\n`) ; les boutons du plan étaient à 12 px, sa règle du 12 août veut la même forme partout : capsules, écran et planches (republiées). **Pas du lot** : `test-garde-fusion-main` (outillage Windows), `boutons-arrondis` sur `DessinerLePlan.tsx` et `ArrosageClient.tsx` de l'autre session, `devis-parti-signet`, `envoyer-la-facture`, `facture-impayee` au navigateur : à comparer sur la base de `main` (`verifier-rouge-prealable`) |
| sur la pression au nez de robinet (19 octobre) : *« il faut faire le calcul lambda avec la pression et le débit, comme on fait pour le compteur… si on part du robinet pour aller à la nourrice, c'est la même chose. En fait, ça ne change rien. »* Et : *« les dalles de l'outil dessin, normalement, c'est bon »* | **le calcul ne bouge pas** : règle écrite dans `.claude/rules/arrosage.md`, tenue dans `test-regles-du-patron.ts` (37 : même pression dans les deux montages et au compteur à mesure égale), question fermée dans `TODO.md` et §471. Les dalles : réglées par l'autre session, plus rien à lui demander |
| capture de la planche du robinet, réseau 3 : *« Les SBE 3/4 et 1/2 ne sont pas nommés comme les tuyères et les tés, il faut les marquer sous le plan, pour chaque réseau »* | **fait** sur les deux planches (republiées) et dans l'écran (`postes.ts`, `compteDuPlan`) : « Sur ce plan : 7x tuyère 1800, 6x té taraudé, 1x coude taraudé, 7x SBE 1/2", 7x SBE 3/4". », le filetage lu sur les coudes SBE du catalogue ; un cas dans `test-arrosage-postes.ts` (17 verts) |
| *« 1 tu peux coder pas de batterie »* (la planche du robinet, https://claude.ai/artifact/Bcdsm4bPC3KDZ5CDhYv5tX, validée) | **CODÉ, sans batterie** (`ARCHITECTURE.md` §471) : `src/lib/arrosage/robinet.ts` (ses deux montages, les pièces validées BRO3493, SP1151, MID6362, Plasson 16 rigide, OPL70302520, OPL70303220, noms lus au catalogue ; le départ : Ø16 seulement tout en goutte-à-goutte, sinon le diamètre de l'amenée ; le manque de voies), `MontageAuRobinet.tsx` (la pile sur l'axe de vissage, photos debout servies depuis `public/arrosage-robinet-photos/`), `LePlanDuJardin.tsx` (chips du montage, double sortie, grillage et téflon sous elle, chips du départ, « L'outil choisit le Ø25 », pas de nourrice ni de numéro au nez de robinet, la croix du robinet et sa légende seulement au nez). `parametres.robinet` porte le choix, `parametres.piquage` la place du robinet en mètres (lue par `poserSurLeTerrain`, 3e argument) : au nez de robinet les réseaux partent de là. **Le calcul n'a pas bougé** : au nez de robinet, la pression se calcule encore avec l'amenée piquage→nourrice et le trajet du regard du croquis ; **à lui demander** avant de changer ce chiffre. Suites : 4 cas dans `test-arrosage-postes.ts` (16 verts), 1 règle dans `test-regles-du-patron.ts` (36). Capture : `ecran-du-plan-robinet-nez.png`, `ecran-du-plan-robinet-nourrice.png`. Les sept `eslint-disable` des `<img>` des écrans du plan sont devenus des « pansement assumé » (la suite rougissait depuis le commit de l'écran), entrée dans `TODO.md` |
| « les deux photos je les valide » (grillage bleu Bricomarché FITT, téflon Wikimedia) | validées : `grillage-bleu.jpg` et `teflon.jpg` restent dans l'outil, rien à changer |
| « Si le programmateur est en nez de robinet, il le garde et il prévient qu'il manque des voies » | règle écrite dans `.claude/rules/arrosage.md` ; le plan au robinet montre le jardin entier dans les deux montages et dit « Il manque 3 voies au programmateur : il en a 1, ce jardin demande 4 réseaux » (`arrosage-plan-robinet.html`, republié) |
| devant « Changer une seule pièce / Changer les 4 » : *« il faut faire un choix avec le nombre de pièces à modifier. On clique et on choisit 1, 2, 3, 4. Pareil pour la suppression »* | **fait** sur le plan et le robinet (commit `1a9012af`) : deux rangées, Changer 1 2 3 4 et Supprimer 1 2 3 4 ; `nrEnAttente` porte `{ ref, n }`, la remplaçante entre dans la liste avec `q: n` et `de: ref`, « Remettre les N » ressort aussi les remplaçantes. Puis, devant « Changer les 7 » sur la chaîne d'une tête : *« c'est valable pour toutes les pièces où il y en a plusieurs, je vais pas te le redire à chaque fois »* : la chaîne d'une tête (Changer 1 à 7, Supprimer 1 à 7, les premières têtes entières d'abord) et les lignes de la liste en mode « Modifier ma liste » (Supprimer 1 à q, la ligne reste avec « k en moins ») suivent, sur le plan et le robinet. Règle écrite dans `.claude/rules/arrosage.md`, à tenir dans l'écran quand on le codera |
| la planche des tuyères (point 4) : *« c'est validé, juste il faudrait expliquer ce que SAM et PRS veut dire et les autres acronymes. Il manque les buses MP Rotator »* | « Les mots » ajoutés au bas de `arrosage-tuyeres-buses.html` (SAM, PRS, VAN, R-VAN, 1802 à 1812, escamotable, MP Rotator), et les MP Rotator montrées depuis le RELEVÉ (`buses-a-trancher.json`, Aqua Plus p. 10), marquées « pas encore dans le calcul » : le catalogue ne les a pas, leur entrée se fait avec les buses à trancher (point 2 plus bas). Puis *« va me chercher la photo des buses MP Rotator »* : **trouvées par nous**, une par modèle sur dvs-beregnung.de (MP1000 bordeaux `media/image/product/5250/lg/mp-rotator-1000-90-ig-90-210-r-46-m-mp1000h-garten-bewaessern.jpg`, MP2000 noire `…/5255/lg/mp-rotator-2000-90-ig-90-210-r-64-m-schwarz-hunter-mp2000h.jpg`, MP3000 bleue `…/5260/lg/mp-rotator-3000-90-ig-90-210-r-91-m-blau-hunter-mp3000h.jpg`), recadrées sur la buse : `appli/arrosage-photos/mp1000.jpg`, `mp2000.jpg`, `mp3000.jpg`, posées à côté de chaque tuyère sur la planche. **VALIDÉES par lui le même soir** (*« les photos MP Rotator sont validées »*) : elles entreront dans `PHOTOS` des planches et de l'outil avec les MP Rotator elles-mêmes, quand il aura dit si elles entrent au calcul maintenant ou après les buses douteuses |
| sur le plan : *« il faut commencer par mettre les pièces du compteur à la nourrice. Ensuite, la nourrice 4 voies. Voilà l'ordre. »* | **fait** : le bloc « Du compteur à la nourrice » (té égal, PEHD, ajouter une pièce) passe en tête de `arrosage-plan.html`, avant la nourrice ; les pièces des réseaux restent sous « Les pièces des réseaux ». Le robinet avait déjà cet ordre. La vue éclatée n'a pas été touchée |
| « 1 oui je pense que c'est le mieux » : les MP Rotator entrent au calcul maintenant, avec la page 10 | **fait** : neuf buses Hunter `serie:'MP Rotator'` dans les deux copies du catalogue (NA2301 à NA2323, `pourType:'tuyere'`, 2,8 bar, débits par angle, portées du tableau, `aVerifier` sur l'écart 4,1 contre « 4,9 à 9,1 » de l'en-tête et sur la colonne 270° vide de la MP1000). **Comme les R-VAN, un secteur par référence : `busesDe` ne les choisit pas seule**, elles sont au catalogue et dans les listes, posables à la main ; aucun plan ne bouge (règle ajoutée dans `test-regles-du-patron.ts` : 9 références, des tuyères, 0,17 / 0,33 / 0,82 à 360°, le 12 × 12 garde ses 9 turbines). La version Toro (MP1000T…) n'entre pas : ni portée ni débit sur la page. Les deux instantanés `arrosage-schema-calcul.js` et `arrosage-plan-calcul.js` reconstruits (entrées esbuild dans le scratchpad : quatre exports, plus `dessinerPlan` pour le plan). La planche des tuyères lit désormais les MP Rotator dans `CAT.buses`. Contrôles verts : règles du patron (35), catalogue Aqua Plus, calcul, plan dessiné, tirets, flèches, une seule source, trois maquettes ; `verifier-maquette-arrosage-plan.mjs` plante comme avant |
| devant les deux rangées de neuf boutons : *« Pourquoi tu ne mets pas un bandeau déroulant avec le choix ? On choisit le nombre. Fais-moi une planche pour ça. Et une fois que je valide, tu me le modifies pour tous les endroits où il y a plusieurs pièces. »* | planche `appli/arrosage-choix-du-nombre.html`, https://claude.ai/artifact/S17ET7hcips6W3QcySxPvL : **A** un bandeau « Combien » (sélecteur natif, roue de l'iPhone, part sur « toutes les 9 ») puis Changer / Supprimer ; **B** un bandeau par geste, le geste part dès que la roue se ferme. **Il a choisi la A** (*« mets-moi la A partout où il y a des choix multiples, dans les deux planches arrosage et robinet »*) : **fait**, `menuNombre(n, gesteChanger, gesteSupprimer)` dans le plan et le robinet rend le bandeau « Combien » (sélecteur natif, part sur « toutes les N ») puis Changer / Supprimer dont le libellé suit le nombre ; `nChoisi()` lit le bandeau ; la nourrice, la chaîne d'une tête et les lignes de la liste l'emploient. Règle écrite dans `.claude/rules/arrosage.md` |
| *« la phrase en rouge, toucher une pièce pour la modifier, il faut dire pour la nourrice, toucher un numéro. Qu'on comprenne que ça sert à rien de toucher les pièces de la nourrice. »* | **fait**, même place, plan et robinet : « Touchez une pièce pour la changer ou la supprimer. Pour la nourrice, touchez un numéro. » |
| au robinet, nez de robinet : *« la phrase en rouge n'a aucun sens pour le programmateur en nez de robinet, il n'y a pas de nourrice. Et là, un programmateur une voie, et en dessous 4 réseaux, il n'y a pas un problème ? »* | **fait** : la phrase ne parle du numéro qu'avec la nourrice ; le manque de voies se lit en rouge SOUS le programmateur, dans la pile du robinet (« Il manque 3 voies : il en a 1, ce jardin demande 4 réseaux. »), et il quitte les réserves du bas. C'est sa règle du soir (garder et prévenir), mise là où il regarde |
| *« Ok, le plan d'arrosage est validé, il est fini, tu peux le coder, mais ne lance pas de batterie. Une fois qu'on aura donné le plan, l'endroit où on se repique, la pression, c'est ça que j'ai envie que l'outil me sorte. »* | **CODÉ le soir même, sans batterie** (`ARCHITECTURE.md` §470, `TODO.md` pour ce qui reste). `src/app/paysage/arrosage/LePlanDuJardin.tsx` remplace l'ancien bloc du plan de `ArrosageClient.tsx` : le piquage d'abord, la nourrice éclatée (SVG sur photos mesurées, `nourrice-eclatee.ts`, `photos-nourrice.ts`), les cases sonde, grillage, téflon, les réseaux un par un (`PlanDessine` prend `reseau`), les pièces de chaque réseau posées sur le plan avec la chaîne d'une tête (`PiecesDuReseau.tsx`), le rail du goutte-à-goutte avec ligne ou boucle et couronnes, la liste par nourrice puis réseau avec « Modifier ma liste » (`ListeDesPieces.tsx`), le message au fournisseur, les mots du plan, et les deux feuilles (menu avec « Combien », la A, et choix dans le catalogue : `FeuillePiece.tsx`). En pur : `le-plan.ts` (le calcul partagé serveur et écran), `postes.ts` (les pièces posées, le compte, la liste, le message), `retouches.ts` (les gestes), `choix-de-pieces.ts`, `mots-du-plan.ts`, `photos.ts` (la table de la planche, 525 références). Les photos sont servies depuis `public/arrosage-photos/` (copie d'`appli/`). Suite : `scripts/test-arrosage-postes.ts` (12 verts, dont « ce que l'écran pose est ce que la liste compte »). L'écran s'est REGARDÉ par `npx tsx scripts/capture-plan-arrosage.ts <dossier>`, qui rend désormais l'écran entier avec Tailwind compilé (`ecran-du-plan.png`). Types, lint, pansements, code mort, couches, tirets, flèches, chartes : verts. **Pas porté** : le montage au robinet (planche pas validée) ; aucune suite navigateur n'ouvre l'écran avec un plan, il faut l'IA |
| « Problème sur le calcul », capture de l'outil de dessin B, feuille « Dalles » : longueur 7, largeur 1, écart 0,57, « 3 dalles sur 4,49 m » | diagnostic donné : dans `arrosage-dessiner-plan.js` (fichier de l'AUTRE session), Longueur et Largeur sont la taille d'UNE dalle et la rangée va d'un point touché à l'autre (4,49 m) ; le 7 n'entre pas dans le compte, et l'écran ne le dit pas. **Question posée, sans réponse** : la longueur tapée est-elle celle de la rangée, ou la rangée reste entre ses deux points et l'écran doit l'écrire ? Et qui corrige. Ne pas toucher au fichier sans sa réponse |

## LA DEUXIÈME SESSION DU 18 OCTOBRE AU SOIR S'EST ARRÊTÉE PLEINE — l'état exact

Tout ce qu'elle a fait est écrit plus bas (« SES RÉPONSES… », « Et ensuite… », « Puis… », « Encore… », « Et… », « Et encore… »), commité sur la branche jusqu'à `896216a7`. Les planches en ligne, toutes republiées : le plan https://claude.ai/artifact/5JivFEkQW2X7DpwoLnMzHB, le plan au robinet https://claude.ai/artifact/Bcdsm4bPC3KDZ5CDhYv5tX, la vue éclatée https://claude.ai/artifact/LXfjCHKAbZUm78ncXpVqjn, les pièces du robinet https://claude.ai/artifact/WwTin3f2Zvq42RiobvWErG, le té au départ https://claude.ai/artifact/7XSwo4VmJr8hWK9cpDrxfe.

**Ce qui l'attend encore (à lui reposer court)** :
1. valider les photos trouvées par nous : le grillage avertisseur (Bricomarché, FITT) et le téflon (Wikimedia, `PTFE_Rolls.png`) ;
2. le passage en pointillés calculé quand la distance est connue (sa règle, écrite, pas codée : il faut d'abord savoir si les places des zones sont cotées) ;
3. l'outil de dessin du plan (une autre session en a reçu le prompt) ;
4. les questions plus anciennes de ce relais : buses douteuses, fiche du tube Toro, avis général sur la planche du 16 octobre.

**Pour publier une planche** : copier le fichier d'`appli/` dans un dossier du scratchpad avec la transformation décrite plus bas, et envoyer avec lui CHAQUE photo de `PHOTOS` absente de l'artifact (lister ses fichiers d'abord), plus `arrosage-plan-calcul.js` ou `arrosage-schema-calcul.js` reconstruits par esbuild si le calcul a bougé. Une autre session publie aussi sur ces planches : un refus de publication donne sa version, la fusionner dans le fichier d'`appli/` avant de renvoyer.

## OÙ ON S'EST ARRÊTÉ — 18 octobre 2026 au soir (à lire en premier)

La session du 18 octobre a fini pleine. Ce qui suit est l'état exact ; le
reste du document garde l'historique (lire les corrections comme elles sont
barrées ou annotées).

**Les planches en cours, celles qu'il regarde maintenant :**

| Planche | Lien | Ce qu'il attend / ce qu'on attend de lui |
|---|---|---|
| Le plan d'arrosage (`appli/arrosage-plan.html`) | https://claude.ai/artifact/5JivFEkQW2X7DpwoLnMzHB | C'est LA planche de l'écran à coder. Validé dessus : nourrice éclatée en tête, réseaux sur le plan (pointillé seulement sous le réseau qui l'emprunte, avec la raison), pièces de chaque réseau **posées sur le plan du jardin** (té égal sur le croisement, arroseur à gauche du trait et té taraudé à droite juste dessous), chaîne d'une tête « la B » (« + » vissé, double flèche autour du PEBD emboîté), pièces avec cadre sans fond blanc, liste par nourrice puis réseau, message au fournisseur modifiable (« réf. » seul), grillage avertisseur et sonde de pluie à cocher, couronnes 50 ou 100 m, « deux, en circuit fermé », aucune durée d'arrosage |
| Le plan au robinet (`appli/arrosage-plan-robinet.html`) | https://claude.ai/artifact/Bcdsm4bPC3KDZ5CDhYv5tX | Ses deux montages : nez de robinet SANS nourrice, ou nourrice avec le robinet pour départ. Double sortie proposée. Départ Ø16 (goutte-à-goutte seul), Ø25 ou Ø32 choisi par l'outil, modifiable. Le montage est éclaté sous « Le piquage », sur un axe. **À lui faire regarder** |
| Les pièces du robinet (`appli/arrosage-pieces-robinet.html`) | https://claude.ai/artifact/WwTin3f2Zvq42RiobvWErG | **Son oui ou non par pièce** : BRO3493, Solem BL-NR SP1151, Buddy AEV11401 / AEV11422, raccords femelles Plasson 16, 25, 32 x 3/4" (OPL70301620, OPL70302520, OPL70303220). Photos découpées du catalogue, hors outil tant que non validées |
| La nourrice éclatée | https://claude.ai/artifact/JEXjH6tjyFLQJKePMUEBZc | Validée, puis **corrigée par lui** : pièce 6 = DURA Manchon union 1" FF (ODU329010, SA photo `union-ff.jpg`), pièce 7 = raccord mâle Plasson 25 x 1" (OPL70202526). Vanne de purge retournée (vis en haut, poignée à gauche), « Arrivée d'eau » avec une flèche qui monte au PEHD, « R4 goutte-à-goutte » |

**Les questions ouvertes, à lui reposer telles quelles :**
1. Les pièces du robinet : oui ou non pour chacune (lien ci-dessus).
2. Plus de réseaux que de voies au programmateur en nez de robinet (le BL-NR n'a qu'une voie, le Buddy deux) : l'outil refuse le nez de robinet et garde la nourrice, ou il le propose en prévenant qu'il manque des voies ?
3. Les besoins en eau par saison (`SAISONS` dans `calcul.js`) n'ont aucune source de lui : a-t-il ses chiffres ? (on n'affiche plus de durée, mais le calcul s'en sert)
4. Les buses douteuses, qu'il vérifie lui-même (10SS / 35SS, PRECISION 15Q et 8F, PSU 17A, Maxi-Paw 06, Mini 8 buse 2,5) ; le tube Toro (fiche de SON tube 2 l/h 33 cm : pression mini, autorégulant ou non).
5. La planche de ses demandes du 16 octobre (https://claude.ai/artifact/Aw7JKKNFKZ7ggG9MERVWcj) : clavier iPhone corrigé (toucher ailleurs le referme), son avis général reste à venir.

**SES RÉPONSES, 18 octobre 2026, plus tard dans la soirée (session suivante) :**

| question | sa réponse |
|---|---|
| 1. pièces du robinet | « oui ». Les deux programmateurs en nez de robinet (Solem BL-NR SP1151, Buddy AEV11401 / AEV11422) : **bons**. La double sortie BRO3493 : photo grise refusée, puis **SA photo** (envoyée par lien, `appli/arrosage-robinet-photos/BRO3493.jpg`) avec le nom et la réf. Aqua Plus : *« pas besoin d'avoir 36 références, avec cette photo et le nom n'importe quel fournisseur sait de quoi on parle »*. **Validée ; les autres doubles sorties sont supprimées.** Les raccords Plasson 25 et 32 x 3/4" : validés |
| autres programmateurs | *« oui, tu peux me montrer d'autres marques sans référence Aqua Plus »*, puis **gardés** : Solem LR-NR (SP1152, Aqua Plus p. 26) et Rain Bird ZEH-TMR (1ZEHTMR, fiche truffaut.com). Les Gardena 1874 et 1889 et les Claber 8410 et 8488 sont **retirés** de la planche |
| le robinet sur le plan | sa règle : une **petite croix blanche et « robinet » à côté**, au lieu du rectangle (le trait à gauche retiré à sa demande), et la croix dans la légende des symboles. Le même signe sur un croquis se lit comme le piquage sur un robinet (`lire-croquis.ts`, consigne du modèle). Écrit dans `.claude/rules/arrosage.md` |
| le départ après le robinet | sa correction : *« le raccord Plasson à bague blanche ne fonctionne que pour du PE 25 ou 32 »*. Ø25 : raccord femelle 25 x 3/4" ; Ø32 : raccord femelle 32 x 3/4" ; **Ø16 rigide : PAS le Plasson OPL70301620, un autre raccord taraudé 3/4" pour du 16**. Proposé, à lui faire valider : **embout Palaplast taraudé 16 x 3/4", MID6362** (p. 49, déjà au catalogue) |
| 3. besoins en eau par saison | *« oui, on ne donne pas les durées d'arrosage ni les périodes à arroser »*. **Fait** : `SAISONS`, durées, passages, pluviométrie, heures de départ (`DEPART`, `LEVER`) retirés des deux copies du calcul, des instantanés `arrosage-plan-calcul.js` et `arrosage-schema-calcul.js` (reconstruits), de l'ancienne page `appli/arrosage.html` et de son essai `appli/tests/e2e.js`. Règle ajoutée dans `test-regles-du-patron.ts` (vue rouge sur l'ancien calcul). `arrosage-planche-calcul.js` (planche du 16 octobre) n'est pas reconstruit : elle n'affiche aucune durée |
| le départ en Ø16 | **souple** : embout Palaplast taraudé 16 x 3/4" MID6362, SA photo (neoverda.fr 1015-001). **rigide** : raccord à compression **Plasson** taraudé 16 x 3/4", tout noir, SA photo (arrosage-distribution.fr), `plasson-16-rigide.jpg`, sans référence. *« Je vais t'envoyer d'autres photos de la même gamme pour le 16 rigide : des tés et des manchons de réparation »* : reçus : manchon (PLA_1730), té égal (PLA_1732), té taraudé, coude, manchon fileté, mis sur fond blanc à sa demande, rangés avec leurs adresses dans `docs/arrosage-releve-photos/plasson-16-rigide/`, et posés sur la planche des pièces du robinet sous « La gamme Plasson du Ø16 rigide », chacun nommé « … à compression Plasson 16 rigide ». La photo à bague noircie et l'embout gris du revendeur sont **supprimés** (sa demande). **Entrées dans la liste des raccords** (*« on peut les rajouter à la liste de nos raccords, avec les photos »*) : `CATALOGUE.raccords16Rigide` (les deux copies), SANS référence (*« je ne sais pas si c'est ça la référence »*), noms à sa façon : « manchon à compression Plasson 16 x 16, pour 16 rigide », « té à compression Plasson 16 x 16 x 16 »…, photos dans `appli/arrosage-photos/plasson16-*`, « Réf. du fournisseur » à l'écran. Ajoutées à la liste « ajouter / changer une pièce » des planches plan, vue éclatée et robinet. Le filetage du té taraudé et du manchon fileté : **3/4"** (sa réponse). **Republiées le 18 octobre au soir** : le robinet, les pièces du robinet, le plan et la vue éclatée (ces deux-là avec les photos des raccords PE de l'autre session, qui n'étaient pas encore en ligne) |
| le pointillé du plan au robinet | *« il n'y a aucun endroit où il y a un pointillé »* : le robinet de l'exemple était posé à la place de la nourrice, un mètre hors de la pelouse ; son dessin cachait le pointillé d'un mètre que la phrase annonçait. Corrigé dans la planche : `ROBINET_POSE`, sur le bord de la pelouse |

**Et ensuite, le même soir** : (1) le texte du pointillé ne se met que sous le réseau dont le pointillé SE VOIT : un passage caché sous le rectangle de la nourrice (moins de 0,5 m dehors) n'a ni pointillé ni phrase (`liaisonsDuReseau`, plan et robinet) ; sur le jardin d'exemple, seul le Couloir garde sa phrase. (2) La **sonde de pluie** se coche juste au-dessus de la nourrice éclatée ; cochée, sa photo et son nom s'y montrent, et on la change ou la supprime comme une autre pièce (la liste de la nourrice la compte telle qu'elle est posée).

**Puis** : (3) le PEHD du goutte-à-goutte se pose sous le titre du réseau comme pour les autres, pas en travers du rail ; sa longueur reste « à mesurer » (le calcul ne trace pas la ligne d'un goutte-à-goutte). (4) « En pointillé, » est remplacé par de petits tirets noirs dessinés en tête de la phrase. (5) Le **grillage avertisseur** coché se montre avec une photo et ses rouleaux de 100 m, sans pouvoir se changer (il n'existe qu'en bleu). **Sa photo est trouvée par nous** (Bricomarché, grillage bleu eau potable 0,3 x 100 m, FITT : https://assets-big.cdn-mousquetaires.com/medias/domain11440/media4160/624916-8yurd7x654-large.jpg), `appli/arrosage-photos/grillage-bleu.jpg` : **à lui faire valider**.

**Encore** : (6) la case du grillage est sous celle de la sonde, au-dessus de la nourrice ; cochés, la sonde (à gauche) et le grillage (à droite) s'affichent sur une ligne. Au nez de robinet, sans nourrice, la case du grillage vient seule à sa place. (7) Le départ au robinet propose aussi **Ø16 souple**, qui prend l'embout Palaplast MID6362.

**Et** : (8) la phrase du grillage, à la source (`pieces.ts`), raccourcie à sa demande (« beaucoup trop longue ») : « Rouleau de 100 m. 83 m de tranchée au total. Les pointillés et le tuyau d'amenée ne sont pas mesurés. » (9) Le robinet en ligne montrait encore l'ancien embout gris pour le Ø16 souple : les planches publiées gardent leurs anciens fichiers tant qu'on ne les renvoie pas. Remplacé par SA photo. **Piège : après avoir changé une photo dans `appli/`, la renvoyer à CHAQUE planche qui l'emploie.**

**SA RÈGLE DU TÉ ÉGAL AU DÉPART (18 octobre au soir) — VALIDÉE (« oui, c'est exactement ça ») ET CODÉE** dans `plan-dessine.ts` (l'arrivée compte comme une branche au point d'entrée ; un losange par té égal), règle dans `test-regles-du-patron.ts`. Ses diamètres : 25x25x25 en Ø25, 32x32x32 en Ø32, té à compression Plasson Ø16 en 16 rigide, té Palaplast MID6321 en 16 souple (le calcul ne pose aujourd'hui que du Ø25 sur les réseaux : les autres diamètres serviront avec le Ø32 et le goutte-à-goutte au robinet). Historique : *« si on descend du robinet et qu'on a un réseau qui va à droite, à gauche, il nous faut un té égal 25x25x25 si on est en Ø25, sinon un té égal 16x16x16 à compression si on est en 16 rigide »*. Vérifié dans le calcul (`plan-dessine.ts`, degré des pieds) : le point d'entrée d'un réseau ne compte pas son arrivée, donc une ligne qui part dans deux sens n'a **aucun** té égal compté. Même défaut sur le plan à nourrice : Pelouse avant (+1) et Pelouse arrière (2 au lieu de 1). Planche pour qu'il le voie : `appli/arrosage-te-depart.html`, https://claude.ai/artifact/7XSwo4VmJr8hWK9cpDrxfe. La correction touche le calcul : **lui demander son oui**, et ce qu'il faut en Ø32 (té 32x32x32 ?) et en Ø16 souple. Fait sans attendre : au robinet, le Ø16 ne se propose plus quand il y a des arroseurs (*« ça sera forcément du 25 ou du 32 »*).

**À FAIRE, SA RÈGLE DU 18 OCTOBRE AU SOIR (pas codée)** : un passage en pointillés dont la distance se connaît (cotes entre les zones, plan à l'échelle, outil de dessin du plan) se CALCULE, entre dans le tuyau et la tranchée, et la phrase « Sa longueur doit être mesurée » ne s'affiche pas. Il faut d'abord que le calcul sache si les places des zones sont cotées ou seulement estimées sur le croquis (`lire-croquis.ts` rend des fractions estimées). Écrit dans `.claude/rules/arrosage.md`. Fait le même soir : la phrase finit par « Sa longueur doit être mesurée. ». Une AUTRE session a publié des mesures d'axes de la nourrice (HAUT / COLONNE) sur le plan au robinet sans les commiter ici : reportées dans `appli/arrosage-plan-robinet.html` ; le plan et la nourrice éclatée ne les ont pas, à voir avec elle.

**Et encore, le même soir** : (10) une case **Téflon** avec la sonde et le grillage : « téflon 12 mm le rouleau », Aqua Plus **BDV999** p. 34, 1 rouleau, qui se change ou se supprime ; il compte avec le départ. **Photo à lui faire valider** : Wikimedia Commons `PTFE_Rolls.png` (licence libre), recadrée, `appli/arrosage-photos/teflon.jpg`. (11) Sa demande : *« il faut que l'utilisateur puisse modifier ou supprimer toutes les pièces qu'on lui propose »*, sur TOUS les plans. Fait : les pièces du robinet (double sortie, programmateur, raccord, tuyau). Puis, même soir : les pièces de la nourrice se touchent par leur ligne de **légende numérotée** et dans le **bac « Avec la nourrice »** (clé `nr:<réf>`, `groupeNourrice` applique suppressions et changements) ; et un bouton **« Modifier ma liste »** au-dessus de l'envoi au fournisseur : chaque ligne de chaque groupe se supprime (barrée, « Remettre ») et chaque groupe reçoit « Ajouter une pièce » (`modifierLaListe`). Puis : la **chaîne d'une tête** (té ou coude, SBE 3/4", PEBD Ø16, SBE du haut, arroseur) se touche aussi, et change ou supprime la pièce sur toutes les têtes du réseau (`chaines`, gestes `*-chaine`) ; une pièce de nourrice en plusieurs exemplaires propose « Changer une seule pièce » / « Supprimer une seule pièce » (`nrUne`, la remplaçante entre dans la liste de la nourrice) ; une pièce changée montre la photo de sa remplaçante ; au robinet, grillage et téflon sont sous la double sortie. **PIÈGE PAYÉ** : une autre session a ajouté ~110 photos dans `PHOTOS` sans les envoyer aux planches en ligne, d'où les points d'interrogation bleus. Avant de republier, lister les fichiers de l'artifact (`scope: files`) et envoyer chaque photo que `PHOTOS` emploie et qui manque.

**SON IDÉE DU 18 OCTOBRE AU SOIR, DEUX PLANCHES FAITES, IL A CHOISI LA B (détail juste en dessous)** : *« au moment de faire la photo du plan, est-ce qu'on pourrait pas mettre un petit outil de création du plan ? Ça ouvrirait une page où il y aurait un carré déjà sélectionné, et l'utilisateur peut dessiner ses différentes zones et inclure ses métrés. Ce serait un plan en plus que tu comprendrais et qui serait facile pour toi. »* Une autre session s'en charge, sur une planche dans `appli/`, rien dans `src/app` avant son choix.

**Faites le 18 octobre au soir, deux planches à comparer :**

| | lien | fichier |
|---|---|---|
| A, au doigt : on trace la zone, puis on tape ses cotes (le dessin ordonne) | https://claude.ai/artifact/SW33SH1u9PgBm2r3hSreuC | `appli/arrosage-dessiner-plan-a.html` |
| B, à l'échelle : on tape les cotes, la zone se pose à sa taille, on la glisse | https://claude.ai/artifact/49tTsbNf3VGn3J1KagG9mT | `appli/arrosage-dessiner-plan-b.html` |

Le code commun : `appli/arrosage-dessiner-plan.js` et `.css` ; `appli/arrosage-dessin-calcul.js` est l'instantané esbuild de `etatDuCroquis`, `LIBELLES` et `longueurDeLAmenee` (aucune ligne réécrite). Ses réponses avant les planches : **rectangles, la haie en trait ; le terrain a ses métrés ; deux boutons au départ (photo ou dessin)**. L'outil rend exactement un `CroquisLu`, comme la photo, avec des fractions prises sur un carré dont le côté est le plus grand côté du terrain. Ce qui manque se dit avec `LIBELLES` ; l'amenée sort de `longueurDeLAmenee` (en A elle peut être refusée si le dessin n'est pas à l'échelle, en B jamais).

**Trouvé en les faisant, à lui dire avant de toucher au calcul :**
1. **Le massif** : je lui ai demandé « haie et massif en trait » en lisant `lire-croquis.ts` ; or le calcul (`calcul.js`, `TYPES.massif`, forme « nappe ») mesure le massif en **surface** (L × l), alors que la photo le rend en mètres linéaires (`lire-croquis.ts`, `L: lineaire ? null`, et `actions.ts` ligne 152). Un massif lu sur une photo arrive donc au calcul sans L ni l. Les planches traitent le massif en surface. Non corrigé.
2. **Une photo qui n'est pas carrée** : `echelleDuCroquis` mêle les estimations prises sur la largeur et sur la hauteur de l'image ; sur une photo en 4:3, une unité de fraction ne vaut pas les mêmes mètres dans les deux sens. Non corrigé, à regarder.

**SON CHOIX, le 18 octobre au soir :** *« je pense que le B est le mieux parce qu'il faut que ça soit à l'échelle. Et ensuite, il faut aussi pouvoir mettre la largeur de la haie, pas simplement la longueur. »* La A reste en planche, écartée. **Fait sur la B** (même lien, republiée) : la haie n'est plus un trait, c'est une bande longueur × largeur posée à l'échelle, et les deux cotes sont demandées. Sa longueur part au calcul en `ml`, comme avant ; sa largeur part dans un champ **neuf**, `largeur`, que ni `CroquisLu` ni `calcul.js` ne connaissent. **Question à lui poser avant de coder : à quoi la largeur sert dans le calcul ?** Aujourd'hui une haie reçoit une ou deux lignes à SON choix (`lignesHaie`), et une ligne arrose une bande de 1 m (`LARGEUR_ARROSEE_PAR_LIGNE`) : la largeur pourrait seulement se dessiner, ou proposer le nombre de lignes (il garde la décision). Rien dans `src/` avant sa réponse.

**SA RÉPONSE : « oui, la 2 »** : la largeur PROPOSE le nombre de lignes, il décide. Fait sur la B : jusqu'à 1 m de large, une ligne proposée, au delà deux ; « Une / Deux » à toucher dans la feuille, « Proposé : … » dessous ; le choix part en `lignesHaie` (le nom du calcul). Au delà de 2 m, l'écran dit « Deux lignes arrosent 2 m, … en fait 2,5 m. » (le calcul ne connaît qu'une ou deux lignes). **Attention** : `LARGEUR_ARROSEE_PAR_LIGNE` n'existe plus dans le code (parti avec les durées) ; la règle du mètre par ligne vit seulement ici, au relais. Rien dans `src/`.

~~« Une / Deux »~~ **corrigé par lui le même soir** : *« il ne faut pas forcément mettre une touche, une ou deux, parce que si le carré il est plus grand, peut-être qu'il en faudra 4, 5 »*. Désormais : une ligne par mètre de large, arrondi au-dessus (2,5 m : 3 lignes ; 4,5 m : 5), réglable par « − » et « + », sans plafond ; la phrase « Deux lignes arrosent 2 m » est retirée. **À changer dans le calcul quand on codera** : `calcul.js` ligne 1136 ne connaît que 1 ou 2 (`Number(z.lignesHaie) === 2 ? 2 : 1`).

**Sa remarque suivante** : *« je peux poser un carré de pelouse de 12 par 12 alors que mon cadre fait 10 par 10, il faut pouvoir bloquer ça »*. Fait sur la B (`cotesTropGrandes`) : une zone dont une cote dépasse celle du terrain ne se pose pas (« Ne tient pas dans le terrain, qui fait 10 × 10 m. », les champs en rouge) ; « Tourner » refuse aussi si la zone tournée ne tient plus ; et si le terrain rapetisse sous une zone posée, elle passe en pointillé rouge, « Pas de plan : … ne tient pas dans le terrain de … » et « Faire le plan » disparaît. **À garder quand on codera** : la même règle dans l'écran ET dans l'action serveur.

**LA LIMITE DES RECTANGLES, sa question du même soir** : *« si le terrain n'est pas vraiment carré ou rectangulaire, qu'il y a des zones un peu arrondies, comment on va faire ? »*, puis la photo d'un vrai plan fait main (M. et Mme Labrunye, Le Vésinet, « Échelle 2/100 ») : massifs en festons autour des arbres, ronds, courbes partout, la pelouse est ce qui reste. *« Si on doit reproduire tout ce qui est encadré en marron, dans l'outil c'est pas possible. »* **Il a raison**, et la photo a la même limite : `calcul.js` et `lire-croquis.ts` ne connaissent que des rectangles (L × l, `largeurFraction` × `hauteurFraction`). Le terrain, lui, n'est qu'un cadre : son rectangle englobant suffit. **Proposé, attend son oui** : (1) une planche où la photo du plan se pose en fond, l'échelle se donne (celle du plan ou une cote), et l'on suit les contours au doigt par des points qu'on peut courber ; un massif n'y donne que sa surface (le goutte-à-goutte se compte dessus), une pelouse son contour exact ; (2) ENSUITE, avec son accord, le calcul des pelouses en forme libre : têtes le long du bord réglées à l'angle, puis l'intérieur, et la couverture vérifiée point par point (80 à 100 %). Le (2) est le gros morceau et décide si l'outil sert aux vrais jardins.

~~(1) tracer sur le plan en fond~~ **refusé par lui** : *« si j'ai la photo du plan, j'ai aucun intérêt à le redessiner dans l'appli, j'ai juste à le donner à l'outil ; l'outil sait déjà traiter le plan. Là, c'est si jamais j'ai pas le plan. »* **Attention, à lui redire au bon moment** : la photo est lue en rectangles elle aussi (`lire-croquis.ts`), un plan comme celui du Vésinet n'en sortira pas fidèle ; le (2) reste ouvert pour les deux chemins. **Sa demande à la place, faite sur la B (même lien, republiée)** :

| | ce qu'il a dit | ce qui est fait |
|---|---|---|
| l'échelle | *« un centième, un deux centième, pour être plus précis »* | « Échelle » : tout le terrain, 1/200, 1/100. Sur l'écran, 1 m = 1 cm à 1/100 ; le plan grossit, traits et textes gardent leur taille (`TRAIT`). Plan agrandi : le doigt fait glisser le plan, et ne déplace que la zone **choisie** en la touchant (sinon on ne pouvait plus glisser, tout l'écran étant couvert de zones) |
| les arbres | *« des ronds un peu chiffonnés ; on marquerait arbre et on mettrait la taille du rond »* | outil « Arbre » : toucher le centre, nom et **diamètre** ; rond festonné |
| les dalles | *« on cliquerait un endroit, puis un deuxième, et ça nous les mettrait sur la distance ; largeur, longueur ; on clique et ça corrige »*, *« dalle de schiste »* | outil « Dalles » : toucher le départ puis l'arrivée ; nom, longueur (en travers), largeur (dans le sens de la marche), **écart** ; le nombre se compte et se centre (« 20 dalles sur 13,24 m. ») ; toucher la rangée la rouvre, « Tourner » échange les deux cotes |

**L'écart entre deux dalles, il ne l'a pas donné** : le champ reste vide (dalles jointives), rien n'est supposé. **Ni les arbres ni les dalles n'entrent au calcul** : ils partent dans deux champs neufs de `CroquisLu` (`arbres`, `dalles`) et l'écran le dit (« Les arbres et les dalles se dessinent, le calcul ne les lit pas encore. »). Ce qu'ils devraient y changer (un arbre masque le jet, une dalle n'est pas à arroser) est à lui demander.

**Sa correction des dalles, même soir** (capture : longueur 1, largeur 6, écart 0,5, « une dalle sur 3,15 m ») : *« on comprend mal ; moi je pensais que c'était la longueur entre la première et la deuxième dalle ; on rajoute la longueur qui est préécrite au moment où on clique, comme ça on sait que c'est sur 6 mètres, et ensuite la longueur et largeur des dalles »*. Fait : la feuille porte d'abord **Distance** (remplie par les deux touches, corrigible : l'arrivée glisse dans la même direction, le départ reste), puis « Longueur d'une dalle », « Largeur d'une dalle », « Espacement entre deux dalles ». Une dalle plus large que la distance est refusée (« Plus large que la distance, qui fait 3 m. »), une distance qui sort du terrain aussi.

**CODÉ le 18 octobre au soir**, sur son *« non, c'est bon ça, tu peux coder, lance pas de batterie »* (commits `65cdf726` et `857f0398`) :

| | où |
|---|---|
| l'écran : « Dessiner le plan » sous la photo, sans la déplacer, puis l'outil de la planche B entier | `src/app/paysage/arrosage/DessinerLePlan.tsx`, branché dans `ArrosageClient.tsx` |
| le dessin part par le formulaire de la photo (champ caché `dessin`), le serveur le relit et le fait rejoindre la photo après la lecture, sans IA | `actions.ts` (`planDuCroquis`), `src/lib/arrosage/dessin-du-plan.ts` (`lireLeDessin`, `croquisDuDessin`, `zonesQuiDebordent`, `lignesProposees`) |
| « Compteur » ou « Robinet » posé règle « Le piquage se fait… », qui commande le débit | `DessinerLePlan.tsx` |
| le massif en surface partout (photo, serveur, dessin) : il était lu en mètres linéaires, et ne recevait aucune ligne | `zoneMesuree` (`croquis-complet.ts`), `lire-croquis.ts` |
| la haie à plus de deux lignes, jusqu'à vingt | `calcul.js` (deux copies), `consignes.ts` (`lignesHaie`) |
| les preuves | `scripts/test-dessin-du-plan.ts` (vu rouge d'abord : haie à 4 lignes, massif photographié, module absent), `test-arrosage-e2e.ts` « le plan dessiné au doigt se calcule, sans lire de photo » (17 cas verts contre un serveur du port 3004 sur `atlas_test`) |

Les arbres et les dalles ne partent PAS au serveur (le calcul ne les lit pas) ; l'écran le dit. Aucune batterie jouée, à sa demande. Rien sur `main`. *(Depuis : le lot entier est parti sur `main` le 19 octobre, `70ef3861`, l'outil de dessin compris.)*

**SA RÉPONSE DU 19 OCTOBRE, sur les arbres et les dalles :** *« lorsqu'on pose des dalles, tu peux mettre un petit bouton, une petite question : est-ce qu'on les arrose ou non ? Si on ne les arrose pas, il faudra sur le plan d'arrosage les utiliser comme si c'était la fin de la délimitation : les arroseurs viendront se poser dans l'angle le long des dalles, pour ne pas les arroser. Et l'arbre, c'est à prendre en compte sur le passage, mais je pense que tu ne peux pas faire grand-chose : dans tous les cas, ça arrosera le tronc. »*

| | |
|---|---|
| l'arbre | **rien à changer** : il se dessine, il ne part pas au calcul ; la ligne « Les arbres et les dalles se dessinent, le calcul ne les lit pas encore » est retirée de la planche (sa décision, plus une réserve) |
| la question | « On les arrose ? » Oui / Non dans la feuille des dalles, **sans réponse d'office** (« Dites si on les arrose. ») |
| non arrosées | la rangée **coupe** la zone qu'elle traverse (`morceaux`) : au-dessus, au-dessous, à gauche, à droite de la bande ; chaque morceau part au calcul comme une zone (« Pelouse arrière 1 », « … 2 »), et le calcul pose déjà ses têtes aux angles et le long des bords. **Vérifié au vrai calcul** : 12 × 12 coupée par une allée de 1 m, têtes aux angles et le long de l'allée des deux côtés ; 12 turbines sur 2 réseaux, contre 9 sur 1 sans allée |
| la bande | toute la distance tapée, d'un point touché à l'autre, sur la longueur des dalles en travers (la borner aux dalles laissait un bout de gazon à chaque extrémité) |
| droite ou refusée | à moins de 10° d'un axe, elle se redresse en gardant sa distance ; au-delà, « Pour ne pas les arroser, posez la rangée droite, couchée ou debout. » (le calcul ne connaît que des rectangles) |
| **l'aimant, VALIDÉ le 19 octobre** | un bout de rangée à moins de 50 cm du bord d'une zone va jusqu'au bord (le doigt ne touche jamais le bord exact : sinon une lanière de 15 cm devenait une zone). Sa réponse : *« vaut mieux qu'il y ait 30 cm de dalle qui soit arrosée par des arroseurs que l'autre problème »*. Gardé à 50 cm |
| à l'écran | « Les dalles coupent Pelouse arrière en 2 parts. » ; « en 2 parts » dans les cotes ; les morceaux en pointillé vert ; le nom dans le plus grand morceau |
| aux couleurs de l'appli | boutons actifs en `plein` et non plus noirs, tous en pilule, titres en `ui-serif` (sa règle du 19 octobre, « pareil pour tout ») |

**Planche seulement** (`appli/arrosage-dessiner-plan.js`, republiée : https://claude.ai/artifact/49tTsbNf3VGn3J1KagG9mT). **Rien dans `src/` avant son oui.** Quand il le donnera : les dalles non arrosées partent au serveur (`lireLeDessin` les relit, droites seulement), le découpage vit dans `dessin-du-plan.ts` (`croquisDuDessin`), une suite dans `test-dessin-du-plan.ts` (rouge d'abord), et l'écran `DessinerLePlan.tsx` reprend la question ; ses boutons actifs y sont encore en `ink`, à passer en `plein` avec.

**SA DEMANDE SUIVANTE, 19 octobre** (une maison de 10 × 10 dans un terrain de 20 × 20, collée au fond, glissée de gauche à droite) : *« quand je le colle à gauche, il me fait le calcul automatique de là où je le colle jusqu'au bout ; plus je le décale, plus les mètres descendent, un compteur qui décompte ; et pareil pour tout ce qu'on peut déplacer, une ligne horizontale, verticale, avec les bonnes distances »*. **Fait sur la planche B** (republiée) : l'objet tenu ou touché porte ses quatre cotes jusqu'aux bords du terrain, en traits de cote dorés avec leurs têtes, refaites à chaque pas du doigt (`dessinCotes`, `emprise` : zones, arbres, dalles, nourrice, piquage) ; une cote nulle (collé au bord) ne se dessine pas. Vu : posée au milieu 5 / 5 / 5 / 5 m, collée au fond puis glissée : 3,8, 2,6, 1,5 m à gauche. **Proposition de nous, à lui faire valider** : le doigt avance par pas (`auPas`) de 10 cm sur tout le terrain, 5 cm à 1/200, 1 cm à 1/100. **À lui demander** : sa « maison » est posée comme une PELOUSE (aucun outil pour un bâtiment) et le calcul l'arroserait ; faut-il un outil « Maison » qui ne s'arrose pas, et qui coupe la zone qu'il chevauche, comme les dalles non arrosées ? Rien dans `src/`.

**SES DEUX OUI, 19 octobre** : *« 1, oui. Et ce qui serait bien, c'est qu'on puisse faire aussi 2, 3, 2 centièmes, qu'on puisse changer le chiffre 1. Et 2, la maison, oui, tu peux l'ajouter. »* **Fait sur la planche B** (republiée) : le pas du doigt est **validé** (10 cm sur tout le terrain, 5 cm à 1/200, 1 cm à 1/100 et au-delà) ; « Échelle » propose tout le terrain, 1/200, 1/100, **2/100, 3/100, 4/100, 5/100** (valeurs 50, 33,33, 25, 20 : `etat.echelle` reste le dénominateur) ; l'outil **« Maison »** (type `maison`, forme `obstacle`) pose un rectangle gris coté, à l'échelle, qui ne part PAS au calcul et **coupe** la zone qu'il chevauche (`coupeurs` : les dalles non arrosées et les maisons ; `morceaux`) ; l'écran dit « Maison coupe Pelouse en 3 parts. », ou « … couvre … entièrement, cette zone n'entre pas dans le plan. ». Vu : pelouse 20 × 20, maison 10 × 10 au fond, morceaux 20 × 10, 5,6 × 10, 4,4 × 10. Rien dans `src/` avant son oui sur la planche.

**LE SENS DES DALLES, corrigé le 19 octobre** : *« les dalles, souvent, elles se mettent d'office à l'envers, on est obligé de les tourner »*, puis *« à chaque fois que je les pose, pour qu'elles se mettent comme j'ai envie, il faut que je clique sur retourner, et ensuite elles s'alignent bien »*. **La longueur d'une dalle se pose désormais dans le sens de la rangée, la largeur en travers** (c'était l'inverse) : « Tourner » n'est plus que l'exception. Corrigé à la racine dans `rangeeDeDalles` (planche) et `rangee` (écran, `DessinerLePlan.tsx`, déjà sur `main` avant cette correction), et tout ce qui en dépend : le dessin, la bande coupée, l'emprise des cotes, le compte de la feuille, et le refus « Plus longue que la distance » (sur la longueur). Vu dans les deux : 1 × 0,4 sur 6 m, espacement 0,2, « 5 dalles sur 6 m. », chaque dalle 1 m le long de la rangée (l'écran réel joué contre un serveur du port 3004 sur `atlas_test`).

**LES COURBES, sa demande du 19 octobre** : *« si je reste appuyé sur un carré de pelouse au milieu et que je le décale vers l'intérieur ou l'extérieur, que ça crée une courbure ; je peux l'étirer vers la gauche ; pareil pour le dallage, ça peut créer un dallage en S ; les massifs pareil, ils ne sont pas forcément linéaires, les pelouses aussi, on serait plus proche de la vérité »*. Mon avertissement (le calcul ne sait poser des arroseurs que dans des rectangles) et **sa règle** : *« il faut juste qu'ils l'expliquent, mais qu'ils ne refusent pas. Ils disent que ça sera quand même arrosé. »* **Fait sur la planche B** (republiée) :

| | |
|---|---|
| le geste | une zone choisie (pas la maison) montre un point vert au milieu de chaque côté ; une rangée choisie, deux (au tiers et aux deux tiers) ; on tire, la courbe passe par le doigt (`tirerCote`, Bézier du second degré ; `tirerDalles`, du troisième : deux tirages font le S) ; « Tirez un point vert pour courber. » ; « Redresser » dans la feuille |
| la zone courbe | part au calcul comme **le rectangle qui l'entoure** (`cadreDe`), en pointillé à l'écran ; « Les côtés courbes de Pelouse sont arrosés comme le rectangle qui l'entoure, 13,94 × 10,07 m. Les arroseurs du bord peuvent mouiller un peu au-delà. » ; massif, potager, haie : « Le goutte-à-goutte de Massif est compté sur le rectangle qui l'entoure, 8 × 5,75 m, un peu plus de tube que la forme. » |
| la rangée courbe | les dalles se posent le long de la courbe, tournées comme elle ; la « Distance » est sa longueur le long de la courbe, et la corriger agrandit toute la rangée ; une courbe qui sortirait du terrain ne se prend pas |
| non arrosée et courbe | **ne coupe pas** la zone (le découpage ne donnerait pas des rectangles) : « Les dalles en courbe ne coupent pas Pelouse : elles sont arrosées avec cette zone. » |
| reste | le calcul des pelouses en forme libre (têtes le long de la courbe, couverture vérifiée) : le gros chantier, pas commencé, à lui proposer quand il le voudra. Rien dans `src/` avant son oui sur la planche |

**SA SUITE, sur une capture** (une pelouse au haut creusé et au côté droit bombé, une pointe en haut à droite) : *« le bout en pointe de la pelouse, si je veux le rabattre, je ne peux pas, c'est un peu chiant ; il faudrait, si je clique sur le dallage ou la pelouse, avoir une touche pour remettre sa forme originale ; et zoomer sur les dalles avec mes deux doigts, à n'importe quel endroit de la carte, et après avec le slide je me déplace »*. **Fait sur la planche B** (republiée) :

| | |
|---|---|
| les coins | un point **carré** à chaque coin de la zone choisie (`coinATirer`, `tirerCoin`, `z.coins` en mètres depuis le coin du rectangle) : on le tire, les deux côtés et leurs courbes suivent ; reposé à moins de 5 cm, il reprend sa place. « La forme de Pelouse est arrosée comme le rectangle qui l'entoure, 11,39 × 10 m. … » (`formeLibre` = un côté courbe ou un coin tiré) |
| forme d'origine | le bouton **« Forme d'origine »** sous le plan, dès que l'objet touché est déformé (zone ou rangée), et le même lien dans la feuille (ex-« Redresser ») : `formeDOrigine` retire courbes et coins |
| deux doigts | la loupe (`etat.loupe`, de 1 à 40, par-dessus l'échelle choisie ; changer l'échelle la remet à 1) : l'écart des doigts agrandit, le point du plan pincé reste sous les doigts (`commencerPince`, `suivrePince`) ; ce que le premier doigt tenait est relâché à sa place. Un doigt fait ensuite glisser le plan, comme avant. Vu en doigts simulés : 338 px puis 1484 px de large |

**CODÉ LE 19 OCTOBRE AU SOIR, sans batterie** (sa demande : « coder dans l'appli tout ce qui a été validé sur la planche B ») : tout ce qui est ci-dessus, de « SA RÉPONSE DU 19 OCTOBRE » à « SA SUITE », est dans l'écran.

| | où |
|---|---|
| « On les arrose ? », les dalles non arrosées qui coupent, redressées à moins de 10° ou refusées, l'aimant de 50 cm, la maison qui coupe, « Maison coupe Pelouse en 3 parts. » | `dessin-du-plan.ts` (`redressee`, `AIMANT_M`, `morceauxDe`, `phrasesDuDessin`, `croquisDuDessin` envoie les morceaux « Pelouse 1 », « 2 »…) |
| courbes, coins, rangée en S, rectangle qui entoure (exact, sans échantillonner), pas du doigt, cotes aux bords | `formes-du-dessin.ts` (neuf) |
| ce que le téléphone envoie (`maisons`, `dalles` non arrosées, `courbes`, `coins`), relu bornes comprises ; plafond de 40 morceaux | `lireLeDessin` ; l'écran la rejoue sur son propre envoi avant « Faire le plan » |
| l'écran : outil Maison, Oui / Non, échelle jusqu'au 5/100, pincement (loupe de 1 à 40), cotes dorées, points ronds et carrés, « Forme d'origine » sous le plan et dans la feuille, outils actifs en `plein` | `DessinerLePlan.tsx` |
| la ligne « Les arbres et les dalles se dessinent, le calcul ne les lit pas encore » | retirée (sa décision) |

**Un écart avec la planche, voulu** : l'aimant se prend sur le rectangle que le calcul reçoit (`cadreDe`), pas sur le rectangle tapé ; les deux ne diffèrent que pour une zone courbe coupée par une rangée droite. Vérifié : `test-dessin-du-plan.ts` (vue rouge, puis verte), `test-arrosage-e2e.ts` (16 verts, port 3004, `atlas_test`, la maison puis les dalles coupent la pelouse en 4 puis 5 parts et le plan se calcule), l'écran réel regardé à 390 px (cotes 5,6 / 4,4 / 10 m, courbe, 1/100) et un pincement simulé (326 puis 1656 px). Types, lint, les onze suites demandées : verts. **LIVRÉ SUR `main` le 20 octobre** (`70ef3861..3ae91cb3`, son « fusionne une fois vert ») avec les 33 commits du lot : batterie atelier 5, base 459/468 (8 non mesurables, `test-garde-fusion-main` rouge pareil sur `main`), navigateur 185/187 (`test-tva-au-paiement-e2e` rouge sous charge, puis vert deux fois rejoué seul), connexion derrière un proxy verte.

**SA QUESTION SUIVANTE, le même soir** : *« est-ce qu'il y a un endroit pour dire, sur ce carré-là, je veux que ça soit des arroseurs, à cet endroit-là du goutte-à-goutte ? Même lorsque je prends une photo d'un croquis, comment je dis à l'outil… »* **Ce que le code fait aujourd'hui** (`calcul.js`, `materielDe`, `TYPES`) : le TYPE décide. Pelouse = arroseurs (turbines si le petit côté dépasse 4 m, tuyères sinon, ou forcé par la discussion : `consignes.ts`, `materiel` turbine / tuyère / auto) ; massif, potager, haie = goutte-à-goutte, toujours. Aucun moyen de mettre du goutte-à-goutte sur une pelouse ni des arroseurs dans un massif, ni sur la photo (le modèle ne lit que le type). ~~Proposition posée, attend sa réponse : un choix par zone dans l'outil, réglé d'office selon le type ; sur la photo, un mot écrit dans la zone.~~ **TRANCHÉ PAR LUI, refusé** : *« on va pas mettre d'arroseur dans un massif, et on mettra pas de goutte-à-goutte sur une pelouse »*. Le type décide, comme aujourd'hui : pelouse = arroseurs, massif, potager, haie = goutte-à-goutte. Rien à faire, ne pas le reproposer.

**ATTENTION : une autre session travaille dans CE MÊME dossier.** Elle a fait la
planche des photos de raccords PE (https://claude.ai/artifact/R3viQnoxAi7biZ6tD5syYS,
commits `9e9db77f`, `724d500e`, puis `941952ea` qui donne leurs photos validées aux raccords PE de la liste dans `arrosage-plan.html` et `arrosage-vue-eclatee.html`). Avant de toucher à ces fichiers, `git log` pour voir si elle a bougé, et ne jamais jeter son travail non commité : demander au patron.

**Côté `main`** : le lot part de `5e850cc1` ; `origin/main` était à `8d3c0c1d`
(15 commits de plus, rien d'arrosage vu) le 18 au soir. Le lot porte 116 commits,
**jamais poussés**, aucune batterie jouée.

## Où est le travail

| | |
|---|---|
| dossier | `C:/Users/Flori/Desktop/atlas-real-app/atlas-app-aquaplus` (un worktree à part, chemins complets) |
| branche | `lot/catalogue-aquaplus-corrections`, **locale, jamais poussée** |
| base | `origin/main` à `5e850cc1` (vérifier avec `git fetch` qu'il n'a pas bougé) |
| aussi dedans | les branches de l'autre session arrosage, fusionnées avec son accord : `claude/tubes-arrosage-v2`, `claude/tuyeres-et-planche`, `claude/legende-bridee` |
| batterie | **aucune jouée**, à sa demande : *« une seule batterie pour toutes les corrections, à la fin »*, et on le prévient avant. Le lot est de niveau 3 (`npm run niveau`) |
| `main` | **rien n'y part sans son accord** |

Le PDF du fournisseur : `C:/Users/Flori/Desktop/Catalogue-Aquaplus-2026.pdf`
(texte page par page avec `pdfjs-dist`, déjà dans `node_modules`).

## LES PLANCHES, une par une (ce qu'il a validé ou doit regarder)

Les liens sont des pages privées claude.ai (Artifact). Chaque planche a son
fichier dans `appli/`. Pour republier une planche : retirer `<!doctype>`,
`<html>`, les deux `<meta>` du haut et `</body></html>`, remplacer
`<body data-charte="origine">` par `<script>document.body.dataset.charte = "origine";</script>`,
ajouter `<meta name="claude:viewport-fit-sides" content="cover">` sous le
`<title>`, puis publier avec ses fichiers (`arrosage-photos/…`,
`arrosage-schema-calcul.js`) et, depuis une autre conversation, l'`url`.

| Planche | Fichier | Lien | État |
|---|---|---|---|
| **La nourrice éclatée**, 1 à 6 voies, avec ou sans goutte-à-goutte | `appli/arrosage-nourrice-eclatee.html` | https://claude.ai/artifact/JEXjH6tjyFLQJKePMUEBZc (partagée par lien par lui) | **VALIDÉE** le 18 octobre (voir plus bas) |
| **La vue éclatée** du plan entier (amenée, regard, réseaux tête par tête) | `appli/arrosage-vue-eclatee.html` | https://claude.ai/artifact/LXfjCHKAbZUm78ncXpVqjn | gestes « changer / supprimer » et tuyère avec sa buse au pied **faits à sa demande** ; la nourrice validée doit y ENTRER (pas encore fait) |
| **Tuyères et buses** : chaque tuyère Rain Bird avec ses 13 buses à côté | `appli/arrosage-tuyeres-buses.html` | https://claude.ai/artifact/C35XhJEHKrXJNLxDQTRNrB | faite à sa demande, **à lui faire regarder** |
| **Photos des pièces** : valider ou refuser chaque photo | sources dans `docs/arrosage-releve-photos/` | https://claude.ai/artifact/66tzBpLozFXinZJnpNxNR3 (base `choix`) | **toutes tranchées** le 18 octobre : 98 « oui », 17 « non » (`choix-du-patron.json`, recopié de la base de la planche). Le mamelon Dura MM 1" retenu est le 08303 (photo 2), confirmé par sa photo du 18 octobre |
| **Photos des raccords PE** (« changer une pièce ») : une photo par FORME Plasson, prise EN 25 (sa demande du 18 octobre : « donne-moi la photo d'un manchon pour du 25 directement »), qui servira à tous ses diamètres ; 12 formes en 25 (`manifeste-raccords-pe-25.json`), 4 sans photo du 25 gardent la photo de gamme et le disent | `docs/arrosage-releve-photos/manifeste-raccords-pe.json`, `engendrer-planche-raccords-pe.mjs`, `modele-planche-raccords-pe.html` | https://claude.ai/artifact/R3viQnoxAi7biZ6tD5syYS (base `choix`) | **toutes tranchées** le 18 octobre : 18 « oui », 2 « non » (`choix-raccords-pe.json`). Entrées dans `PHOTOS` de `arrosage-plan.html` et `arrosage-vue-eclatee.html` par `entrer-photos-raccords-pe.mjs` : les 202 références de 16 à 63 ont leur photo (une par forme, la 1re validée), les 5 formes déjà validées comprises. Restent sans photo : la gamme Millenium (75 à 110). Hors liste : les 5 formes qui ont déjà sa photo validée (té égal 7040, té taraudé 7140, coude taraudé 7150, raccord mâle 7020, raccord femelle 7030) et la gamme Millenium 75 à 110. Ses choix faits : les recopier dans `choix-raccords-pe.json`, copier les photos retenues dans `appli/arrosage-photos/` |
| Ses demandes du 16 octobre (l'écran Plan d'arrosage) | `appli/arrosage-demandes-16-octobre.html` | https://claude.ai/artifact/Aw7JKKNFKZ7ggG9MERVWcj | **attend son avis** ; rien dans `src/app` avant |
| Le croquis de 350 m de goutte-à-goutte (3 vannes) | (artifact seul) | https://claude.ai/artifact/VukpwXTzLq8mSACriCvhZa | attend son accord sur le découpage |
| **Le plan d’arrosage** : l’écran rendu une fois mesures et croquis donnés (nourrice éclatée, réseaux sur le plan, pièces tête par tête, les mots du plan) | `appli/arrosage-plan.html` (calcul : `appli/arrosage-plan-calcul.js`, qui ajoute `dessinerPlan`) | https://claude.ai/artifact/5JivFEkQW2X7DpwoLnMzHB | faite le 18 octobre à sa demande, **à lui faire regarder**. C’est la planche de l’écran à coder |
| **Importer un devis** : le devis d’un fournisseur lu, ses pièces reconnues avec leur photo, les lignes hors catalogue (choisir la pièce ou laisser hors liste), la nourrice qu’il permet (une électrovanne, un réseau), le croquis qui manque pour le plan | `appli/arrosage-import-devis.html` (engendrée par `docs/arrosage-releve-photos/engendrer-planche-import-devis.mjs` depuis `modele-planche-import-devis.html` ; le devis d’exemple est la liste du calcul pour le jardin de la planche du plan) | https://claude.ai/artifact/C4iQZ5h3E6xgmDZYaKUgnW | faite le 18 octobre sur son « oui ». Sa suite du même soir, **faite** : *« il me refait la vue éclatée de la nourrice avec le nombre de voies qu'il a détectées en fonction des électrovannes, et les endroits grisés, c'est là où il manque des pièces »* : la nourrice est celle de l'écran (`composerNourrice`, empaquetée dans `appli/arrosage-nourrice-calcul.js`), une électrovanne FF compte une voie de goutte-à-goutte, et le bouton « Ajouter ce qui manque à la liste ». Le devis d'exemple est privé du coude FF et de deux unions pour le montrer. Ajoutés le même soir, à sa demande : *« s'il manque d'autres pièces, il faut un bouton pour ajouter des pièces, et à la fin un message pour envoyer au fournisseur »* (« Ajouter une pièce », puis « Envoyer au fournisseur » : ce qui manque et ce qui est ajouté, marque et référence, Copier ou Envoyer) ; et *« il faut pouvoir le prendre en photo »* (« Prendre le devis en photo », l'appareil s'ouvre, ou « Choisir une photo ou un PDF »), sur les deux planches. **À lui faire regarder** ; rien dans `src/app` avant |
| **Prix des fournisseurs** : ses devis Aqua Plus, France Bonhomme ou autre, lus en PRIX D'ACHAT (à part de ses prix de vente de Réglages > Tarifs), affichés à côté des pièces du plan, « le moins cher » pièce par pièce, et un total indicatif HT avec la date des devis et le nombre de pièces sans prix | `appli/arrosage-prix-fournisseurs.html` (`engendrer-planche-prix-fournisseurs.mjs`, `modele-planche-prix-fournisseurs.html`) | https://claude.ai/artifact/4perJc9eRHYA3WvVS4bEoQ | sa demande du 18 octobre au soir. **Aucun prix inventé** : les cases sont vides, il en tape pour voir le total ; dans l'outil, l'IA lit le devis et rien n'est enregistré avant son appui (comme `ImportTarifs.tsx`). **À lui faire regarder** |
| **Le plan au robinet** : ses deux montages (nez de robinet sans nourrice, ou nourrice), double sortie proposée, départ Ø16, Ø25 ou Ø32 | `appli/arrosage-plan-robinet.html` (engendrée depuis `arrosage-plan.html`) | https://claude.ai/artifact/Bcdsm4bPC3KDZ5CDhYv5tX | faite le 18 octobre, **à lui faire regarder** ; les pièces du robinet sont hors calcul tant qu'il ne les a pas validées |
| **Les pièces du robinet** : BRO3493, Solem BL-NR SP1151, Buddy AEV11401 et AEV11422, raccords Plasson 16, 25, 32 x 3/4" | `appli/arrosage-pieces-robinet.html`, photos découpées du catalogue dans `appli/arrosage-robinet-photos/` | https://claude.ai/artifact/WwTin3f2Zvq42RiobvWErG | **attend son oui ou non par pièce** ; question ouverte : plus de réseaux que de voies au nez de robinet |
| La pelouse de 20 × 12 (recouvrement, bridage) | (artifact seul) | https://claude.ai/artifact/L6obDjwoFG3xau3xYPaRXa | **tranchée** le 16 octobre : 80 à 100 %, bridage 40 %, 75 à 105 % si ça fait gagner des sous (`.claude/rules/arrosage.md`) |
| La tête bridée sur le plan | (artifact seul) | https://claude.ai/artifact/Et9YNGL38cyhJ6bBRRqiW8 | **« la B »** le 16 octobre : « bridée à 6 m » |

*Ces deux dernières manquaient au relais ; retrouvées le 18 octobre dans la liste des artifacts.*

`appli/essais.html` liste la vue éclatée, la nourrice éclatée et les tuyères.

## CE QU'IL A VALIDÉ (ne pas rouvrir)

**La nourrice éclatée, électrovannes MM** — *« parfait, c'est exactement ça ;
lorsqu'on est sur des électrovannes MM, c'est ce schéma-là »*, sur le montage
Dura qu'il a envoyé (`mon-irrigation.com/img/cms/Montage-clarinette-dura.png`),
*« sauf que lui a mis un bouchon à gauche »* :

| | de haut en bas |
|---|---|
| le haut | coude MF 1" à gauche, la clarinette (collecteur Dura), le coude **Dura FF 1"** à droite (*« en haut à droite, un coude femelle »*) : la clarinette est FERMÉE |
| l'arrivée, à gauche | mamelon réduit 1"x3/4" (retourné, le 1" en haut), vanne 3/4" FF, mamelon réduit (le 3/4" en haut), **union Dura MF 1"** (*« c'est MF, pas MM »*), raccord **Plasson femelle 25 x 3/4"** (*« les 8, c'est des 25 taraudés 3/4 »*), PEHD Ø25 |
| chaque voie | électrovanne 100 DV MM, union MF, raccord femelle Plasson 25 x 3/4", PEHD Ø25 ; **pas** de mamelon ni d'union entre la clarinette et l'électrovanne (*« tu peux les supprimer »*) |
| la numérotation | l'arrivée à gauche, puis voie 1, 2, 3… de gauche à droite |
| l'alignement | *« les taraudés en face des taraudés »* : chaque photo est tournée de l'angle exact qui met ses deux bouts de vissage l'un sous l'autre, posée sur l'axe de la sortie, un peu écartée |

**Les autres tailles** — *« tout ce que tu as fait est bon, je valide »* :
2 voies = té 1" MMF entre le coude MF et le coude FF ; 4 et 5 voies =
clarinettes 3 et 4 sorties ; 6 voies = clarinette 4 sorties puis le té MMF
avant le coude FF ; 1 voie = le coude MF vissé dans le coude FF.

**La voie de goutte-à-goutte** — *« c'est exactement ça »* : mamelon MM 1",
électrovanne 100 DV FF, mamelon réduit (1" en haut), régulateur FF 3/4",
mamelon réduit (3/4" en haut), puis union MF, raccord femelle, PEHD ; ces voies
sont les DERNIÈRES, à droite. La photo du régulateur (Rain Bird PSI) sert en
attendant les siennes (*« je vais essayer de t'en envoyer »*).

**Le catalogue, corrigé sur ses réponses** (les deux copies,
`src/lib/arrosage/catalogue.js` et `appli/arrosage-catalogue.js`, et les
maquettes qui les citaient) :

| avant | après |
|---|---|
| « Clarinette taraudée 1" pour 2, 3, 4 vannes » | « Collecteur M x F x 2, 3, 4 sorties 1" », Dura (Aqua Plus ODU3010102 à 104) ; la 2 sorties sert 3 voies, la 3 sorties 4, la 4 sorties 5 ou 6 (N sorties = N + 1 voies : *« c'est la fiche qui est bonne »*) |
| raccords PE en 25 « Dura » | **Plasson** (noirs à bague blanche) |
| « Programmateur BL-IP » | **Solem** BL-IP (boîtier tout blanc, sans écran) |
| « Union droite taraudée MM 1" » | « Union droite taraudée **MF** 1" » |
| « Coude 90° taraudé MM 1" » (clé `coude-mm`) | « Coude 1" FF », Dura (clé `coude-ff`, ODU306010), dans les 6 fiches |
| « Raccord mâle 25 1" » (clé `raccord-male25`) | « Raccord femelle 25 x 3/4" », Plasson (clé `raccord-femelle25`, OPL70302520), mêmes quantités, dans les 6 fiches |

**Le calcul du goutte-à-goutte** (`sortiesGoutte`, `couronnesDuTube`,
`calcul.js`, deux copies identiques — `scripts/verifier-arrosage-une-seule-source.mjs`) :

| | sa règle |
|---|---|
| sorties | une tous les 100 m au plus, et au moins une par vanne de la zone |
| raccords Ø25 | par vanne : un coude taraudé 25x3/4" par sortie, un té égal pour chaque sortie après la première |
| sur le coude | boucle : té Palaplast MID6321, aucun bouchon ; ligne seule : **coude Palaplast MID6341** (*« le coude »*) et un bouchon MID6371 ; té laissé ouvert : MID6321 et deux bouchons |
| le tube | Toro UGGCBL23050, compté en **couronnes de 50 m** (*« ça sera 50 m par 50 m »*), une **jonction MID6301** à chaque raccord de couronnes ; un bout de couronne finit une autre ligne sans raccord, jamais deux bouts recollés |
| la haie | une ligne arrose **50 cm de part et d'autre**, une bande de 1 m (`LARGEUR_ARROSEE_PAR_LIGNE`) ; la durée d'une haie se calcule |
| sans sa réponse « ligne ou boucle » | rien n'est compté, et le plan pose la question |

**Les photos** : seules les photos qu'il a validées entrent dans l'outil,
copiées dans `appli/arrosage-photos/<clé>.<ext>`. Une photo qu'il envoie
lui-même passe devant une photo trouvée. Il a envoyé : les deux électrovannes
(MM, FF), le PEHD Ø25/Ø32 (bandes bleues), le PEBD Ø16 rigide (redressé à
l'horizontale), le tube goutte-à-goutte (détouré sur fond blanc), le mamelon
Dura 1"x3/4", l'union MF. La connexion étanche est la **DBM**
(*« je n'utilise que ça »*). Les droits des photos : *« on s'en fiche »*.

**Les autres décisions de ces jours** : le coude SBE-050 se visse sous les
tuyères 1800 et la 3504, jamais sur la ligne ; le BL-IP est un Solem ; les
6 buses VAN et 6 R-VAN Rain Bird ont leur photo (13 buses) ; MP Rotator :
*« je pense comme les tuyères »* pour le débit (confirmé par la fiche Hunter).

## Ce qu'il doit encore trancher (ne pas inventer de réponse)

1. ~~**MP Rotator** : sur une même vanne, avec les VAN, avec les turbines, ou
   seules ?~~ **Tranché le 18 octobre** : *« les MP Rotator sont pour les
   tuyères »*. Elles vont avec les tuyères, jamais avec une turbine. Leur entrée
   au catalogue se fait avec les buses relevées (point 2).
2. **Les 141 buses relevées** (`docs/arrosage-releve-aquaplus/buses-a-trancher.json`) :
   les lettres d'angle Q, T, H, TT, TQ, F (**confirmées le 18 octobre** : Q 90°, T 120°, H 180°, TT 240°, TQ 270°, F 360°) ; les chiffres douteux, il va les vérifier lui-même (liste donnée le 18 octobre, plus 10SS et 35SS aux mêmes débits) ; **MPR+ 12T** : il a envoyé la fiche Toro MPR Plus (p. 22 et 23) le 18 octobre. 12-T = 120°, 0,72 GPM à 30 psi (2,1 bar), soit 0,16 m³/h, 0,64 GPM (0,15 m³/h) en version PC ; portée 12 pieds (3,7 m). Le 0,60 d'Aqua Plus est une coquille. **Son oui le 18 octobre : 0,16**, écrit dans le relevé ; six chiffres douteux (MPR+ 12T 0,60 ;
   PRECISION 15Q 0,089 et 8F 0,124 ; PSU 17A à 90° 0,41 ; Maxi-Paw 06 à 11,4 m ;
   Mini 8 buse 2,5 à 0,56).
3. ~~**Combien de turbines au plus par réseau**~~ : *« oui, reste comme ça »*
   (18 octobre). On ne touche à rien.
4. **Le tube Toro** (18 octobre : 2 l/h tous les 33 cm, déjà au catalogue ; la fiche qu'il a envoyée dit 2,2 ou 3,5 l/h, 31 ou 46 cm, intérieur 14,2 mm, bobine marron : ce n'est pas ce tube, et elle ne donne ni la pression mini ni « autorégulant ») : la fiche (pression mini, diamètre intérieur). Deux tubes
   Toro de 16 mm à 2 l/h existent (BlueLine Classic non autorégulant, BlueLine
   PC autorégulant de 0,69 à 4,14 bar), 14 mm de passage tous deux ; Aqua Plus dit
   « autorégulé ». Sans confirmation, la pression au bout des lignes n'est pas
   vérifiée et le plan le dit.
5. **Les photos à valider encore** (il les envoie, 18 octobre) : le raccord femelle Plasson 25 x 3/4"
   (photos de gamme, gravées 32 x 3/4) ; la 1812 n'a pas de photo validée ; ses
   photos du régulateur sont à venir.
6. La planche de ses demandes du 16 octobre (l'écran), et le croquis de 350 m.
   **Le croquis de 350 m est dépassé** : il compte des couronnes de 100 m, sa
   règle venue après dit 50 m. Il ne se lui redemande pas tel quel.

## Trouvé en faisant la planche du plan (18 octobre), à lui dire avant de toucher au calcul

| | |
|---|---|
| ~~SBE sous la 3504~~ **corrigé le 18 octobre avec son oui** (`pieces.ts` : le SBE du haut suit le filetage du corps au catalogue) | sa décision : le SBE-050 (1/2") se visse sous la 3504. `piecesDuPlan` compte encore le haut des turbines en SBE 075 (3/4") : 33 SBE 075 et 7 SBE 050 au lieu de 20 et 20 sur le jardin d’exemple |
| ~~coude du goutte-à-goutte~~ **corrigé le 18 octobre avec son oui** (`calculerPlan` rend `goutteAGoutte`, `piecesDuPlan` l’exige) | sa règle : un coude taraudé 25x3/4" par sortie. `piecesDuPlan` ne le compte pas (6 coudes au lieu de 7) |
| ~~numéro du goutte-à-goutte~~ | **corrigé le 18 octobre avec son oui** : le calcul numérotait les réseaux dans l’ordre du croquis, la nourrice met le goutte-à-goutte à droite. Le goutte-à-goutte est désormais numéroté en dernier dans `calcul.js` (deux copies), règle tenue dans `test-regles-du-patron.ts` |
| `verifier-maquette-arrosage-plan.mjs` | plante (`getAttribute` sur null), **déjà avant** la correction du 18 octobre : à regarder |
| clavier de l’iPhone | le pavé numérique n’a pas de touche OK : sur la planche de ses demandes, toucher ailleurs le referme (18 octobre). **L’écran de l’appli (`ArrosageClient.tsx`, `inputMode="decimal"`) aura besoin du même geste quand on le codera**, pas vérifiable ici |
| besoins en eau par saison | `SAISONS` dans `calcul.js` (gazon 25 mm par semaine en 3 passages en juillet et août, etc.) : posés par nous le 17 août 2026, **aucune source de lui**. Ils donnent les durées (« 83 min par arrosage »). Question posée le 18 octobre |
| coude taraudé sur le plan | **sa règle du 18 octobre** : un coude taraudé se dessine en ROND CREUX, sous une tuyère comme sous une turbine. Fait sur la planche du plan ; `PlanDessine.tsx` dessine encore un carré creux sous une tuyère, à changer quand on codera l’écran |
| cote coupée | sur le plan dessiné, la cote d’un massif qui touche le bord droit sort du cadre (« 2,4 r ») |

## CORRIGÉ PAR LUI le 18 octobre au soir : les pièces 6 et 7 de la nourrice

*« Je me suis trompé sur le montage. Le 6, c'est le même mais en femelle-femelle, et la pièce en dessous c'est un 25 x 1". »*
Partout où la nourrice les comptait (arrivée, chaque voie, voie de goutte-à-goutte) :

| | avant (validé le matin, ~~barré~~) | après |
|---|---|---|
| 6 | ~~union Dura MF 1" (ODU34MF)~~ | **DURA Manchon union 1" FF**, ODU329010 |
| 7 | ~~raccord femelle Plasson 25 x 3/4" (OPL70302520)~~ | **raccord mâle Plasson 25 x 1"**, OPL70202526 (clé `raccord-male25`) |

Les photos : le raccord mâle reprend `raccord-male25.jpg` (photo de gamme, validée) ; le manchon union FF a **sa photo à lui** (envoyée le 18 octobre, `appli/arrosage-photos/union-ff.jpg`), posée sur le même axe que l'ancienne union. Les tableaux plus haut qui citent l'union MF et le raccord femelle sont à lire avec cette correction.

## Ses décisions du 18 octobre, l'après-midi (planche du plan)

| | |
|---|---|
| grillage avertisseur | case à cocher en bas du plan ; quantité = tranchée + amenée, en rouleaux de 100 m (Aqua Plus p. 58), **sans référence** (« ils sauront ce que c'est ») ; `piecesDuPlan({ grillage })`, règle dans `test-regles-du-patron.ts` |
| couronnes | 50 m par défaut, 100 m au choix (`couronne` dans `calculerPlan`) ; en 100 m la ligne perd la référence Aqua Plus (`sansReference`), qui désigne la couronne de 50 m |
| les pièces | **B, avec cadre** : le blanc des photos se fond dans la vignette (`mix-blend-mode: multiply`) |
| le message | les références s'écrivent « réf. Aqua Plus … » pour un autre fournisseur |
| vanne de purge | retournée sur la nourrice : vis en haut, poignée à gauche |
| durées d'arrosage | **plus jamais à l'écran** (sa règle, écrite dans `.claude/rules/arrosage.md`) |
| cote coupée | corrigée à la racine : le cadre du plan (`plan-dessine.ts`) contient le texte des cotes ; contrôle dans `test-plan-dessine.ts` |
| pièces sur le plan | essai validé dans l'esprit (« j'aime bien ») : chaque tête porte son té ou coude et son arroseur à sa place, le té égal SUR le croisement avec la tête à côté, et sous le plan la chaîne d'une tête avec des « + » (té + SBE 3/4", PEBD Ø16 2 m, SBE 1/2" + arroseur), tuyère avec sa buse. Essai dans le scratchpad, pas encore dans la planche |
| la chaîne d'une tête | **« la B », validée** : « + » là où ça se visse (té ou coude taraudé + SBE 3/4", SBE 1/2" + arroseur), une **double flèche de chaque côté du PEBD Ø16** là où il s'emboîte |
| té égal sur le plan | **sur le croisement** ; juste dessous, l'arroseur à gauche du trait et le té taraudé à droite |
| **à faire, demandé** | (1) un exemple de piquage **sur un robinet** : proposer, sans l'imposer, une **double sortie** sous le robinet (une pour l'arrosage, une pour le client), un **programmateur en nez de robinet**, puis un départ en Ø25 ou en Ø16 rigide ; pièces et modèles à lui demander, rien à inventer. (2) les pièces de chaque réseau **posées sur le plan du jardin**, à leur place, au lieu d'une colonne : une capture d'abord |

## Ce qui reste à faire, dans cet ordre

1. ~~**Lui refaire le topo**~~ (fait le 18 octobre).
2. **Faire entrer la nourrice éclatée validée dans la vue éclatée** (la vue
   éclatée montre encore la nourrice en vrac, dans l'ordre de la fiche).
3. **Les lignes de réseau en Ø32** : aujourd'hui toutes en Ø25 dans le calcul.
   Sa règle : Ø32 quand le Ø25 ne tient pas la pression, puis une vanne de plus ;
   le choix 25/32 à la fin ; raccords en 32 (OPL71403220, OPL71503220,
   OPL704032, té réduit OPL73403225) dans `piecesAjoutables`. **Avant de
   modifier une règle ou un chiffre du calcul, lui en parler.**
4. **Importer le devis d'un fournisseur** (sa demande, `TODO.md`) : planche
   d'abord.
5. **L'écran** (`src/app`), seulement une fois les planches choisies : il suit
   `appli/arrosage-plan.html` (validée dans l'esprit le 18 octobre), puis le
   robinet une fois ses pièces validées. Le clavier numérique de l'iPhone doit
   se refermer en touchant ailleurs (`ArrosageClient.tsx`, `inputMode="decimal"`),
   et un coude taraudé se dessine en rond creux sous une tuyère aussi
   (`PlanDessine.tsx`). Codé pour de vrai,
   la place de chaque té et coude doit sortir du CALCUL, pas de l'écran.
6. **La batterie unique** (`npm run verifier:avant-livraison`, le prévenir
   avant), le document `docs/arrosage-catalogue-aquaplus.md` mis à jour, puis
   la poussée sur `main` **avec son accord**.

## Les pièges rencontrés (pour ne pas les repayer)

| | |
|---|---|
| fins de ligne | les fichiers sont en CRLF : un remplacement par script lit en LF puis réécrit en CRLF, sinon les deux copies du calcul divergent |
| le calcul des planches | **depuis le 29 novembre 2026 : `node scripts/reconstruire-instantanes-arrosage.mjs`**, qui refait les cinq instantanés d'un coup. `appli/arrosage-schema-calcul.js` est un **instantané** : après toute retouche du catalogue ou du calcul, le reconstruire avec esbuild depuis une entrée qui exporte `calculerPlan` (`src/lib/arrosage/calcul.js`), `piecesDuPlan` (`pieces.ts`), `debitRetenu` (`mesure-debit.ts`) et `CATALOGUE` (`catalogue.js`) : `npx esbuild entree.ts --bundle --format=iife --global-name=CALCUL --outfile=appli/arrosage-schema-calcul.js` |
| les guillemets | dans Bash, un texte entre `"…"` qui contient des accents graves exécute leur contenu : écrire les longs textes avec l'outil d'écriture ou une heredoc `<<'FIN'` |
| les photos en local | un `<canvas>` refuse de lire une image ouverte en `file://` : lancer Chromium avec `--allow-file-access-from-files` pour regarder une planche |
| les recherches de photos | un agent en arrière-plan les télécharge dans un dossier temporaire ; les garder dans `docs/arrosage-releve-photos/manifeste.json` (adresse d'origine de chaque photo) |
| `rm` sur une variable | refusé par la sécurité : écrire `"${VAR:?}/…"` ou le chemin en entier |

Ses règles changées se barrent dans `scripts/test-regles-du-patron.ts`
(27 tenues), jamais réécrites. Contrôles verts à la fin de la session : calcul,
règles, catalogue, plan dessiné, une seule source, les quatre maquettes
d'arrosage, tirets, flèches, pansements, code mort, couches, types.

## Ce qu'il ne faut pas faire

- Inventer un chiffre, une référence, un prix, un ordre de montage. Une valeur
  absente reste absente ; une proposition se dit comme telle.
- Recopier un prix du PDF (ce sont des prix clients).
- Réécrire une règle de `test-regles-du-patron.ts` : on barre, on ajoute.
- Lancer une batterie ou pousser sans lui demander.
- Toucher `src/app` avant qu'il ait choisi la planche.
- Tuer un processus par son nom : `Stop-Process -Id <pid>` seulement.

## Les photos des autres pièces (18 octobre 2026)

Sa demande : chercher les photos de toutes les pièces de la liste qui n'en ont pas, et « ne pas montrer des photos de 32 pour du 25 ou inversement ».

| | |
|---|---|
| déjà entrées, sans recherche | 20 pièces de la liste qui sont les pièces de nourrice déjà validées (même référence Aqua Plus) : `entrer-photos-par-reference.mjs` |
| la planche | https://claude.ai/artifact/K7Gc7XTXHB7hSrqcevwa8r (base `choix`), 186 photos, quatre lots : polypro, colliers, robinetterie, tubes ; électrovannes, regards, accessoires d'arroseur ; goutte-à-goutte, électricité ; programmateurs et accessoires |
| ses sources | `docs/arrosage-releve-photos/autres-pieces/` : la consigne donnée aux recherches, les pièces et le manifeste de chaque lot, le générateur |
| écartées par nous | une photo qui montre une autre pièce, un autre modèle ou une autre taille (liste `ECARTEES` et `DESSINS` du générateur) |
| pas cherchées | la gamme Millenium (raccords PE 75 à 110) |
| **état** | **tranché le 18 octobre** : 129 « oui », 1 « non » (`choix-autres-pieces.json`). Les photos validées sont dans `PHOTOS` des planches. Sa règle : *« tout ce que je n'ai pas validé, ce sont les pièces que je ne veux pas garder, on peut les supprimer définitivement »*, sauf les vannes, le PEHD NF, la couronne de 16, les électrovannes, la rehausse de regard et le goutte-à-goutte Ø6. **164 lignes retirées** des deux copies du catalogue et des trois instantanés (`retirees.json`) ; il en reste 545. **UPE225 et UPE232, les tubes PEHD irrigation Ø25 et Ø32, restent** : *« tu les supprimes pas, je vais t'envoyer les photos »* (18 octobre). Leur photo est la sienne, donnée le 18 octobre (media.denismateriaux.com, DEN_483, couronne Polybleu NF 25x3), posée sur fond blanc par `detourer-couronne.mjs` : `pehd-couronne.jpg`, *« tu peux utiliser la même photo pour le diamètre 32 »*. Les couronnes PEBD Ø16 (UPE1116, UPE500600) ont aussi la sienne : `pebd-couronne-16.jpg` (media.adeo.com, déjà sur fond blanc), *« diam 16 »* |

## Les dernières photos (18 octobre 2026, au soir)

| | |
|---|---|
| la planche | https://claude.ai/artifact/JiSURY7eC7G5fgsM66vfSV (base `choix`), 33 photos : les 33 pièces qu'il a gardées sans photo (lot E) et les 64 raccords Millenium (lot F) |
| sources | `docs/arrosage-releve-photos/autres-pieces/` : `pieces-lot-E/F.json`, `manifeste-lot-E/F.json`, `engendrer-lots2.mjs` |
| écartées par nous | trois EZ-Flo dont le vendeur (kipogeorgiki.gr) a retouché l'étiquette : la photo montre une autre version que celle visée |
| sans photo sûre | Richdel 2400 MT 9 V, Hunter PGV-100 JT MM 9 V, (les vannes 1/4 de tour avec purge ont SA photo : sorodist.com 360, marquée DN25, `vanne-1-4-tour-purge-ff.jpg`, sur BVA931, 933 à 936 ; BVA932 garde celle de la nourrice) (les FF ont SA photo : sorodist.com 4295, `vanne-1-4-tour-ff.jpg`, sur les six tailles BVA3861 à 3866) (même image pour toutes les tailles), EZ-Flo FF, MM RMD et MM 9 V, té égal Millenium 75 et 110, adaptateur à bride Millenium |
| à vérifier au catalogue | OPL702090102 est écrit deux fois, en « mâle 90 x 4" » et en « mâle 110 x 4" » : la seconde est sans doute OPL7020110102 |
| **état** | **attend ses choix** ; ensuite, comme la planche précédente : photo validée à toutes les références de son `refs` |

**Ses réponses du 18 octobre au soir, sur cette planche :** *« les deux raccords de Millennium, tu peux les supprimer »* (le té égal 75 et 110, l'adaptateur à bride : 6 références retirées du catalogue et des instantanés, il en reste 539) ; *« les vannes, c'est bon, je t'ai envoyé les photos »* ; *« pour les électrovannes, mets-moi les photos que tu as trouvées, ça suffira »* : les 15 électrovannes et le solénoïde LU3100 du lot E ont leur photo SANS passer par la planche, y compris les trois EZ-Flo à étiquette retouchée ; le Richdel 2400 MT 9 V et la PGV-100 JT 9 V prennent la photo validée du même corps (24 V, et JT FF 9 V). Les 51 électrovannes de la liste ont une photo (`entrer-electrovannes-et-retirer-millenium.mjs`). La planche ne garde que ce qui attend encore ses choix : 20 photos (rehausse, PEHD NF, goutte-à-goutte Ø6, Millenium).

**Toutes les photos sont tranchées (18 octobre 2026, au soir)** : *« c'est bon, toutes les pièces ont été validées »*, 33 « oui » sur la dernière planche (`choix-dernieres-pieces.json`, `entrer-lots2.mjs`). Les **539 pièces** de la liste ont une photo. Neuf photos qu'il avait validées sur la PREMIÈRE planche n'étaient jamais entrées dans l'outil (turbines Hunter HA2210, 2211, 2222, 2225, 2264, 2272, 2274, la 5012 Plus SAM, la tuyère 1812) : elles dormaient dans le dossier de travail d'une autre session ; copiées dans `appli/arrosage-photos/`. Contrôlé à l'écran, catégorie par catégorie, sur la planche du plan : aucune image cassée. **Seul le grillage avertisseur bleu reste sans photo** (pièce de réseau, hors liste).

## Le Ø32 des lignes de réseau : SA RÈGLE DU 18 OCTOBRE 2026 AU SOIR (pas encore codée)

*« Il faudrait calculer ce qui fait gagner le plus d'argent : ajouter un réseau et rester en 25, ou passer en 32 »* ; *« oui, la liste des pièces suit »* ; *« oui »* au choix imposé à la fin.

| | |
|---|---|
| le calcul | rend DEUX plans quand le Ø25 ne tient pas la pression au dernier arroseur : même nombre de vannes en Ø32, et une vanne de plus en Ø25 (puis, si aucun ne tient, on recommence d'une vanne) |
| le choix | le moins cher des deux, chiffré avec SES prix d'achat (Réglages, Mes fournisseurs, planche https://claude.ai/artifact/4perJc9eRHYA3WvVS4bEoQ) ; les deux totaux s'affichent |
| sans prix | aucun prix ne se devine : si une pièce qui DIFFÈRE entre les deux plans n'a pas de prix, on garde son ordre (Ø32 d'abord, puis une vanne) et l'écran dit « faute de prix, Ø32 retenu » |
| les pièces | suivent le diamètre : té taraudé 32 x 3/4" x 32 (OPL71403220), coude taraudé 32 x 3/4" (OPL71503220), té égal 32 (OPL704032), té réduit 32 x 25 x 32 (OPL73403225), PEHD Ø32 (UPE232) |
| imposé | il peut forcer 25 ou 32 à la fin |
| **tranché** | *« non, c'est juste du matériel qui change »* : seul le matériel entre dans la comparaison |
| **⚠ CORRIGÉ PAR LUI LE MÊME SOIR** | *« je pense qu'il faut plutôt une vanne de plus que le 32, sinon tu vas tout me passer en 32 à chaque fois ; il faudra nuancer cette règle mais je ne sais pas comment encore »*. Donc **on ne code RIEN du Ø32 pour l'instant** : le calcul garde ce qu'il fait (une vanne de plus en Ø25), et la nuance (quand le 32 vaut mieux qu'une vanne) **reste à lui**. Ne pas la deviner |
| **pourquoi pas encore codé** | l'autre session code l'écran (`src/app/paysage/arrosage`, `le-plan.ts`, `postes.ts`) dans les mêmes fichiers ; attendre qu'elle ait fini. Et les prix fournisseurs n'existent pas encore |

## Réglages : mes fournisseurs et mes partenaires (18 octobre 2026 au soir)

Ses demandes : *« dans Réglages une catégorie mes fournisseurs, valable pour l'arrosage mais aussi pour du matériel ou autre »* ; *« pas que mes fournisseurs, mais aussi mes partenaires : le prix de la main-d'œuvre de nos collègues »* ; *« quand je dicte mon devis, 3 sacs de ciment, il faudrait qu'il aille se référer à la rubrique pour prendre le prix »*.

| | |
|---|---|
| planche | `appli/reglages-fournisseurs-partenaires.html`, https://claude.ai/artifact/HfsXhoFq4iLtS8FMyrvJqt, **à lui faire regarder** |
| ce qui existe déjà | le devis dicté cherche ses prix dans Réglages > Tarifs (ses PRIX DE VENTE : `rechercher-tarifs-compatibles.ts`, `proposition-prix.ts`) ; sans prix, « à chiffrer », jamais zéro |
| ce que la planche propose | deux rubriques de PRIX D'ACHAT (fournisseurs : articles ; partenaires : main d'œuvre à l'heure, à la journée, au mètre, au forfait), un coefficient de marge, et l'ordre de recherche du devis : 1) son tarif de vente ; 2) sinon un prix d'achat × son coefficient, la source écrite sous la ligne ; 3) sinon « à chiffrer » |
| aucune donnée inventée | tout est vide sauf Aqua Plus et France Bonhomme, qu'il a nommés |
| **deux marges** | *« oui, deux marges »* (19 octobre) : une sur le matériel, une sur la main d'œuvre des partenaires ; faites sur la planche |
| **ordre des prix, tranché** | *« le A »* (19 octobre 2026), sur l'exemple du sac de ciment (vente 12 € ; achat 8 € × 1,30 = 10,40 €) : **son prix de vente (Réglages > Tarifs) passe TOUJOURS en premier** ; le prix d'achat × marge ne sert qu'aux articles sans prix de vente ; sinon « à chiffrer » |
| ⚠ pas un lot arrosage | la planche vit ici faute de mieux ; codée, elle touche `src/app/reglages` et la proposition de prix (gravité ARGENT : niveau 3) |

**Sa remarque du 19 octobre 2026, et ce qu'elle a changé :** *« j'ai ajouté Point P, pourquoi il y a encore écrit le catalogue du plan d'arrosage ? Dans Point P, il doit y avoir écrit mon catalogue, mes prix »* ; *« quand je reçois un devis de mes fournisseurs, une petite base de données où enregistrer les devis »* ; *« quand j'envoie ma liste de pièces à Aqua Plus, il faut que ma liste s'enregistre dans une catégorie »*. Donc, sur la planche Réglages, **chaque fournisseur et chaque partenaire a sa fiche en trois onglets** : Mes prix (ses fournitures ou sa main d'œuvre, prix, date, source), Devis reçus (la photo ou le PDF gardé, sa date ; dans l'outil, ses prix lus passent dans Mes prix après son accord), Demandes envoyées (chaque liste partie chez lui, d'un devis ou du plan d'arrosage, avec sa date). La planche des prix du plan dit « Ce plan chez X » et renvoie à la fiche ; l'import du devis dit « Enregistrée chez Aqua Plus, dans Réglages, Demandes envoyées ». Pour le code : quatre tables par entreprise (sociétés, prix, devis reçus avec leur fichier, demandes envoyées), sous `withEntreprise` et RLS.

**La marge, 19 octobre 2026 :** *« je comprends pas comment ça marche la marge »*, puis, devant une version en pourcentage : *« non, faut la laisser comme elle est ; mais je sais pas si elle s'affilie à Pilou, rien ne me dit quoi que ce soit »*. Donc le COEFFICIENT reste ; sous chaque marge générale s'écrit à qui elle s'applique ; chaque carte porte « Marge × 1,20 » (ou « la sienne ») ; chaque fiche a « Ma marge chez X », vide = la marge générale ; la ligne de devis dit laquelle a servi. Aucune valeur d'exemple dans les cases (une case grise « 1,30 » se lisait comme une marge donnée).

**Une marge par onglet (19 octobre 2026)** : *« sur le matériel, c'est pour les fournisseurs, et la main-d'œuvre pour mes partenaires ; c'est ça qui me perturbait, qu'il y ait les deux dans chaque catégorie »*. La marge sur le matériel ne se montre que sous Mes fournisseurs, celle de la main d'œuvre que sous Mes partenaires. **Garde-fou ajouté** : une marge au-dessus de × 3 est refusée (« 20 » pour 20 % aurait fait payer vingt fois le prix, 480 € les trois sacs de ciment) et l'écran dit quoi taper (« pour 20 % de marge, tapez 1,20 ») ; à garder dans le code.

**La recherche et le rangement des clients, repris (19 octobre 2026)** : *« reprends le filtre qu'on utilise dans l'application, si on a besoin de rechercher les devis ou les listes qu'on envoie, et triés par ordre alphabétique comme pour nos clients »*. Sur la planche : le champ de `ChampRecherche.tsx` (souligné, loupe dorée, ✕, collé en haut), la règle de `recherche-client.ts` (sans accents, chaque mot dans n'importe quel ordre, surligné), les lettres de `bandes-clients.ts` (A à Z, aucune pendant une recherche), et « Aucun fournisseur ne s'appelle « … » ». Partout : la liste des sociétés (trouvées aussi par une fourniture, un devis ou une demande), et dans chaque fiche Mes prix, Devis reçus, Demandes envoyées. Un devis reçu prend un NOM (chantier ou client), sinon « Devis du jj/mm/aaaa ». Dans le code : réemployer ces fonctions, jamais les recopier (`CLAUDE.md` §3).

**Le filtre de DATE, pas un bouton (19 octobre 2026)** : un bouton « Filtre » et un volet « Trier par » avaient d'abord été posés ; sa correction : *« il n'y a pas un filtre dans l'application où on peut trier par date, par jour, par mois, par année ? c'était celui-là que je voulais »*. Et sa consigne du 21 septembre 2026, écrite dans `FiltreDeDate.tsx` : *« enlève tous tes filtres boutons et garde que celui-là »*. Le bouton est RETIRÉ ; Devis reçus et Demandes envoyées portent `FiltreDeDate` à l'identique (le mois entre deux chevrons d'or, éteint au mois en cours ; le toucher ouvre la roue pour un jour ; « Tout le mois » y revient) et la règle de `fichesAMontrer` (une recherche tapée cherche dans TOUS les mois ; sinon la période choisie ; « Aucun devis reçu en septembre 2026 »). L'ANNÉE d'un bloc n'a pas de geste : c'est son choix A du 11 octobre, il le savait ; à lui redemander s'il la veut ici.
## Le 19 octobre 2026, le lot A est codé : Réglages, fournisseurs et partenaires

Codé dans un dossier à part, parti d'`origin/main`, branche
`claude/reglages-fournisseurs-partenaires` (session cloud ; la planche qui fait
foi est la version publiée, https://claude.ai/artifact/HfsXhoFq4iLtS8FMyrvJqt,
plus récente que la copie d'`appli/` sur `main`). Détail :
`docs/fournisseurs-et-partenaires.md`, `ARCHITECTURE.md` §473. **Le Ø32 n'a pas
été touché.** Le lot B (import d'un devis et prix sur le plan) reste à coder ;
il prendra ses prix dans ces tables (`prixAchatCandidats`, `lireDevisFournisseur`,
`enregistrerDemande`).

## Le 19 octobre 2026, le lot B est codé : prix des fournisseurs et import d'un devis

Branche `claude/arrosage-prix-et-devis`, partie du lot A (sa branche aquaplus
locale n'est pas sur GitHub : `HANDOVER.md` dit comment fusionner). Les deux
planches qui font foi sont les versions publiées le 19
(https://claude.ai/artifact/C4iQZ5h3E6xgmDZYaKUgnW,
https://claude.ai/artifact/4perJc9eRHYA3WvVS4bEoQ). Détail :
`docs/arrosage-prix-et-devis.md`, `ARCHITECTURE.md` §474. **Le Ø32 n'a pas été
touché.**

## Le 20 octobre 2026 : la planche « Prix par fournisseur », à lui faire valider

`appli/arrosage-prix-par-fournisseur.html` compare **sur main** (la liste prend
toujours le moins cher de ses fournisseurs) et **la modification** (les
pastilles « Le moins cher », « Aqua Plus », « France Bonhomme » au-dessus de la
liste, et sous chaque prix d'où il vient). Sa demande : *« montre-moi ça avec
une planche et je te le valide ou non »*. **Rien de la modification n'est codé.**

**Puis, le même jour, ses précisions** : *« je choisis toutes les pièces d'Aqua
Plus ou toutes celles de France Bonhomme »* ; *« si pour certaines pièces je
n'ai pas de prix, il faudrait qu'il me l'indique »* ; *« s'il y a des prix, je
dois savoir de qui viennent les prix, que je ne me fasse pas avoir »*. Sur la
planche : « pas de prix chez Aqua Plus » sur la ligne et dans le compte, sous
chaque prix son fournisseur et la date de son devis, et le message au
fournisseur en **A** (sans prix) ou **B** (SES prix seulement, « prix à me
donner » ailleurs, jamais ceux d'un autre). **À lui de choisir A ou B.**

**Sa réponse, le 20 octobre 2026** : *« retire ce que la liste porte, il faut
que ça soit sans les prix d'office »* et *« la liste ne doit pas pouvoir
afficher le moins cher »*. **Tranché** : le message au fournisseur part
toujours sans prix (le choix A ou B est retiré) ; la liste montre les prix d'UN
fournisseur à la fois, celui de la pastille, sans « Le moins cher ». Planche
republiée. **L'écran n'est pas encore aligné** : il prend aujourd'hui le moins
cher (`lesMoinsChers`, branche `claude/arrosage-prix-et-devis`) ; à coder sur
son accord de la planche.

**Puis** : *« ce qu'il faudrait, c'est qu'il nous ouvre le mail avec l'adresse
du fournisseur déjà écrite »*. Sur la planche : une case « Adresse mail » sur
la fiche du fournisseur (Réglages), et un seul bouton « Écrire à Aqua Plus »
(le fournisseur de la pastille) qui ouvre le mail, objet « Commande
arrosage », la liste sans prix dans le corps, telle qu'il l'a retouchée ; la
liste s'enregistre dans ses Demandes envoyées. « Chez qui part la liste » est
retiré. Sans adresse : le mail s'ouvre sans destinataire, et l'écran dit de
l'ajouter. **Pas encore codé**, ni la colonne d'adresse en base. À noter : un
mail ouvert ainsi porte la liste dans son adresse (2 256 caractères pour ce
jardin) ; certains logiciels de bureau la coupent au-delà de 2 000, l'iPhone
non. À éprouver sur son téléphone.

**Puis** : *« on peut faire un message personnalisé en fonction des
fournisseurs, si je note son nom, que ça le garde en mémoire pour les
prochaines fois »*. Sur la planche : le mail se compose en trois morceaux.
Le début (« Bonjour Julien, ») et la fin (« Merci, Florian ») se tapent une
fois par fournisseur et se gardent sur sa fiche ; la liste au milieu est
refaite par l'outil à chaque plan, toujours sans prix, et ne se garde pas.
**Pas encore codé** : il faut deux colonnes de texte sur `societes_achat`
(expand seul, nullable).

**Validée le 20 octobre 2026, et codée le jour même** (sans batterie) : les
pastilles, la source et la date sous chaque prix, « pas de prix chez … »,
« Écrire à … » et son mail, l'adresse sur la fiche, son début et sa fin gardés
(migration 0133). Vu à l'écran ici. Reste : l'essai du mail sur son téléphone.
