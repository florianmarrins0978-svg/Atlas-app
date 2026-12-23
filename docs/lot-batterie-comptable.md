# Une batterie pour trois lots : le ticket en double, la facture d'acompte au dossier, la comptable qui corrige

23 décembre 2026. Trois lots qui touchaient les mêmes fichiers, réunis sur une
seule branche pour une seule batterie.

## La demande

*« Fusionne avec la session 2. Et doublon et paiement et joue une batterie pour vous je veux pa de rustine pas de doublon tout à la racine »*

La session 2 : la facture d'acompte au dossier
(`docs/lot-factures-d-acompte-au-dossier.md`). « Doublon et paiement » :
`docs/lot-ticket-en-double-et-paye-par.md` et `docs/lot-pas-encore-paye.md`.
Avec eux : `docs/lot-la-comptable-corrige.md`.

## Le verdict

| | Verdict | Ce que la correction a supprimé | Fichier |
|---|---|---|---|
| « Doublons et paiement des tickets » (`claude/sharp-hopper-pcbpac`) | **Déjà dans la branche** : aucun commit qu'elle n'a pas | rien : rien à reprendre | `git rev-list --count HEAD..origin/claude/sharp-hopper-pcbpac` : 0 |
| Session 2 (`claude/lucid-turing-glv8jy`), 4 commits | **Fusionnée** | voir les lignes suivantes | `43466d016` |
| Un dossier arrêté qui se refait, et une facture d'acompte faite après son arrêt | **Défaut né de la rencontre des deux lots, corrigé à la racine** : la pièce de l'acompte au FEC devenait la facture d'acompte, une écriture que personne n'avait corrigée ; le dossier refusait alors de se refaire, et une correction de la comptable partait au dossier suivant sans raison. Le contenu d'un dossier ne lit plus que les factures d'acompte faites avant son arrêt, par la règle qui nomme déjà sa ligne de banque (`factureQuiNommeLAcompte`) | rien de plus : le filtre remplace la lecture entière | `src/server/dossier-comptable.ts:217` ; cas neuf de `test-rectifications-db.ts` |
| La liste des factures d'acompte d'un dossier | **Une seule lecture** pour le registre, l'Excel et le FEC, dans la transaction du dossier | `facturesDAcompteDeLEntreprise`, et la première `piecesDesAcomptes`, qui relisait la base | `src/server/repositories/factures-d-acompte.ts` |
| Le nom du justificatif d'une ligne corrigée | **Le même qu'ailleurs** : « Facture d'acompte F…, émise par Cause » | une fin de phrase en dur (« reçu avant la facture ») | `src/server/repositories/lignes-comptables.ts:107` |
| La phrase d'origine d'un acompte à l'écran de vérification | **La même règle qu'au PDF et à l'Excel** (trouvé par la revue) | les deux fins de phrase en dur de l'écran | `src/app/comptable/[jeton]/Verification.tsx`, `origineDeLAcompte` |
| Le compte d'un acompte reçu par la banque | **Défaut trouvé en regardant l'écran, corrigé à la racine** : le FEC écrit l'acompte au 4191 ; l'écran de la comptable, l'Excel et le PDF disaient 411, et son crayon changeait le compte de tous les clients. La ligne se range en « Acomptes reçus », une catégorie qui existait et que rien n'employait pour elle ; le PDF lui donne sa page | le rangement en « Clients » d'un acompte ; le 411 en dur de l'onglet Banque ; un cas de test qui ne mesurait aucune ligne | `src/lib/categories-comptables.ts` (`categorieProposee`, `estPaiementDeClient`), `src/lib/fec-import.ts` (`compteQueLaLigneCredite`) |
| Les montants du PDF | **Un seul format**, `centimesEnEuros` | la copie `euros()` du PDF, que le registre de la session 2 employait encore | `src/server/pdf/dossier-comptable-pdf.ts` |
| Les outils des suites | **Un outil par rôle** : inviter la comptable, poser son code, ouvrir sa session, l'entreprise d'essai. Le code se pose désormais à une adresse et une seule : sous le rôle des suites navigateur, il se posait à toutes | `scripts/_cabinet-de-test.ts`, `effacerLEntrepriseDEssai`, l'invitation recopiée dans cinq suites, le code posé à la main dans une sixième (trouvés par la revue) | `scripts/_session-de-la-comptable.ts`, `scripts/_entreprise-d-essai.ts` |
| ARCHITECTURE | La facture d'acompte au dossier devient §767, après les trois lots de la branche ; ses trois renvois suivent | le second §764 | `ARCHITECTURE.md`, `TODO.md`, `docs/lot-factures-d-acompte-au-dossier.md` |

## Les inventaires

| Liste | Commande | Nombre |
|---|---|---|
| Les commits de chaque session que la branche n'avait pas | `for b in lucid-turing-glv8jy sharp-hopper-pcbpac; do git rev-list --count 3c6cc706b..origin/claude/$b; done` | 4 pour la session 2, 0 pour l'autre |
| Les fichiers que les deux côtés ont touchés | `comm -12 <(git diff --name-only f9ccb6cd0 3c6cc706b \| sort) <(git diff --name-only f9ccb6cd0 origin/claude/lucid-turing-glv8jy \| sort) \| wc -l` | 38, dont 16 dans `src/` |
| Les fichiers que la fusion a écrits autrement que chacun des deux côtés | `git diff-tree --cc 43466d016 --name-only -r \| tail -n +2 \| wc -l` | 40, tous relus |
| Qui lit les factures d'acompte de l'entreprise | `git grep -n "lireLesFacturesDAcompte(" -- src` | 3 lignes : sa définition, le dossier (`dossier-comptable.ts:217`), le cabinet (`acces-comptables.ts:596`) |
| Qui nomme ou ouvre la vente d'une ligne | `git grep -n "venteDeLaLigne(\|venteDemandee(\|clesDesVentes(\|motDeLAcompte(" -- src` | 21 lignes, une définition par règle |
| Les fonctions de `src/` parties avec la fusion | `git grep -n "facturesDAcompteDeLEntreprise\|factureAnnuleeParJeton\|reglementsDuDossierLus" -- src scripts` | 0 appelant restant |
| Qui demande si une ligne est l'argent d'un client | `git grep -n "estPaiementDeClient(" -- src` | 7 appels ; `git grep -n '=== "clients"' -- src` n'en laisse que des titres et des noms : 4 lignes et la définition |
| Les écrans que le niveau rend | `npm run niveau \| grep "Écrans atteints" \| tr ',' '\n' \| wc -l` | 88 |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui l'emploie | Ce qui a été joué |
|---|---|---|---|
| Le contenu d'un dossier ne lit que les factures d'acompte d'avant son arrêt | ce qu'un dossier arrêté lit dans les données du jour : `git grep -n "lireLesFacturesDAcompte(" -- src` | l'aperçu, l'arrêt, la sortie, le regard du patron : `git grep -n "lireLeContenu(" -- src` | `npx tsx scripts/test-rectifications-db.ts` (cas neuf, rouge sans le filtre), `npx tsx scripts/test-facture-d-acompte-db.ts`, `npx tsx scripts/test-dossier-simule-db.ts` |
| Une seule lecture des factures d'acompte | `git grep -n "from(facturesDAcompte)" -- src` : 15 lectures, dont une seule rend la liste d'un dossier (`factures-d-acompte.ts:307`) ; les autres cherchent une facture d'acompte par son règlement, son numéro ou son client, ou la sauvegardent | le registre du PDF, l'Excel, le FEC, le .zip et l'écran en cours : `git grep -ln "facturesDAcompteDuDossier(" -- src` | `npx tsx scripts/test-dossier-trois-fichiers.ts`, `npx tsx scripts/test-dossier-comptable-pdf.ts`, `npx tsx scripts/test-dossiers-comptables-db.ts`, `npx tsx scripts/test-acces-comptables-db.ts` |
| Le justificatif d'une ligne corrigée | `git grep -n "reçu avant la facture" -- src` | l'Excel (onglets « Achats » et « Factures payées ») et le PDF, par `pieceEnMots` : `git grep -n "pieceEnMots" -- src` | `npx tsx scripts/test-corriger-chez-la-comptable-db.ts`, `npx tsx scripts/test-rectifications-db.ts` |
| La ligne de banque ouvre la vente qu'elle paie | `git grep -n "venteDeLaLigne(" -- src` | son relevé, l'espace, le lien, l'écran de vérification : `git grep -ln "venteDeLaLigne(\|venteDemandee(" -- src` | `npx tsx scripts/test-acompte-par-la-banque-db.ts`, `npx tsx scripts/test-annulations-chez-la-comptable-db.ts` |
| L'acompte de la banque rangé en « Acomptes reçus » | un compte affiché que le FEC n'écrit pas : lu dans `src/lib/excel-du-dossier.ts:186`, `src/server/pdf/dossier-comptable-pdf.ts:1435`, `src/app/comptable/[jeton]/lignes-a-verifier.ts:108` | le relevé du patron, l'ordre du PDF, le surplus d'un virement, le FEC, les corrections : `git grep -n "estPaiementDeClient(" -- src` | `npx tsx scripts/test-corriger-chez-la-comptable-db.ts` (cas refait, rouge avant : 411 au lieu de 4191), `test-dossiers-comptables-db.ts` (40), `test-rectifications-db.ts` (20), `test-dossier-simule-db.ts` (19), `test-verification-comptable-db.ts` (13), `test-annulations-chez-la-comptable-db.ts` (7), `test-fec-au-hasard.ts` (1 500 dossiers), `test-dossier-comptable-pdf.ts` (32), `test-dossier-trois-fichiers.ts` (32) |
| Les outils communs des suites | `git grep -n "UPDATE codes_comptables\|inviterUnComptable(" -- scripts` : un seul de chaque, hors `test-acces-comptables-db.ts` qui éprouve l'invitation elle-même | `git grep -ln "_session-de-la-comptable\|_entreprise-d-essai" -- scripts` : 9 suites | `npx tsx scripts/test-acces-comptables-db.ts`, `test-annulations-chez-la-comptable-db.ts`, `test-corriger-chez-la-comptable-db.ts`, `test-facture-a-payer-db.ts`, `test-facture-d-acompte-db.ts` ; `test-acces-comptable-e2e.ts`, `test-annulations-chez-la-comptable-e2e.ts`, `test-corriger-chez-la-comptable-e2e.ts`, `test-factures-d-acompte-chez-la-comptable-e2e.ts` |

## Les contrôles

### Les suites jouées sur la fusion, avant la batterie

- **Les suites base et pures qui importent un des fichiers croisés** : 34, vertes
  (15 pures, 19 base). Parmi elles `test-acces-comptable`,
  `test-achats-par-la-piece`, `test-photos-debout-pdf`, `test-zip-du-dossier`,
  `test-dossier-comptable-pdf`, `test-dossier-trois-fichiers`,
  `test-rectifications-db` (20 cas), `test-dossiers-comptables-db` (40),
  `test-sans-banque-la-suite-db` (49).
- **Les suites navigateur des écrans touchés** : 18 sur la fusion (184 cas),
  vertes : `annulations-chez-la-comptable`, `corriger-chez-la-comptable`,
  `verification-comptable`, `acces-comptable`, `attestation-comptable`,
  `retour-comptable`, `dossiers-comptables`, `pour-mon-comptable`,
  `facture-d-acompte`, `factures-d-acompte-chez-la-comptable`,
  `facture-a-payer`, `tva-virement-de-la-banque`, `acompte-coche`,
  `acomptes-notes`, `sans-banque-la-suite`, `photo-du-check-up`,
  `periodicite-tva`, `tva-au-paiement`. Rejouées après les corrections de la
  revue ou du 4191 : les trois premières, `acces-comptable`,
  `attestation-comptable`, `dossiers-comptables`, `pour-mon-comptable`,
  `acomptes-notes` et `factures-d-acompte-chez-la-comptable`, vertes.
- **Un rouge au premier passage**, dans `acomptes-notes` : la suite jouée avant
  elle laissait un client dont le nom répondait au libellé cherché. Sur une base
  neuve, 17 cas sur 17 ; aucun code changé.

### Les écrans regardés

| Écran | Ce qu'il montre |
|---|---|
| Ventes du dossier en cours, chez la comptable | « Facture d'acompte n° F… », son client, son devis, 360,00 € |
| La ligne de banque d'un acompte, à vérifier | « Acomptes reçus », « 4191, Clients, avances et acomptes reçus sur commandes » et son crayon, « Ouvrir la facture » ; elle disait « Clients, 411 » avant la correction |
| Le registre des ventes du PDF, imprimé par le générateur de la planche | la facture d'acompte à son rang, au 4191, hors du total ; « Moins l'acompte F… » sous la facture des travaux |
| La page « Acomptes reçus 4191 » du PDF | les deux acomptes, par leur devis et par leur facture d'acompte |

## La batterie

Jouée une fois, le 23 décembre 2026 de 15 h 53 à 17 h 40 (UTC),
`npm run verifier:avant-livraison`, sur `aa16419a8` : **774 suites du dépôt sur
775, 270 suites navigateur sur 271**, la connexion derrière un proxy verte.
Deux rouges, aucun dans l'application.

| Rouge | La cause, lue | La correction à la racine | Ce qu'elle a supprimé |
|---|---|---|---|
| `test-jour-du-patron.ts` | la suite gardait une permission de couper un jour à la main dans `src/server/dossier-comptable.ts`, où plus rien n'en coupe (`veille()`, un doublon parti en `123cb56dc`) | la permission est partie | sa ligne dans `COUPES_D_UN_JOUR` |
| `test-corriger-chez-la-comptable-e2e.ts`, 3 cas sur 9 : le dossier refusait de se refaire | le serveur des suites navigateur tournait sous un rôle qui voit les données de toutes les entreprises. Refait par lui, le dossier prenait une facture de l'Atelier Démo, laissée par une suite d'avant (`F2026-000008`, 1 440 €), et n'était donc plus celui qu'on avait arrêté. En ligne le serveur est cloisonné : la facture d'un autre n'y entre pas (`test-corriger-chez-la-comptable-db.ts`, 13 cas sur 13 sous `atlas_app`) | une suite qui monte sa propre entreprise est servie comme en ligne, sous `atlas_app` ; les autres gardent leur serveur (`scripts/run-e2e-tests.ts`, `chezElle`) | deux contournements écrits dans ces suites depuis la veille : un compte relatif au lieu de « 1 facture » (`annulations`), des noms à numéro pour ne pas croiser ceux d'une autre (`corriger`) |

- **Le même défaut avait déjà rougi la batterie du 22 décembre**
  (`docs/lot-batterie-acomptes-annulations.md`) : la suite avait alors été
  adaptée, le serveur laissé tel quel. C'était une rustine ; elle est retirée.
- **Un contournement du même genre reste**, dans
  `test-factures-d-acompte-chez-la-comptable-e2e.ts` : un compte relatif au lieu
  de « 1 facture d'acompte ». Devenu inutile, sans danger. Retiré puis remis :
  cette suite verte touche l'argent, et la changer après la batterie en
  redemandait une entière (`npx tsx scripts/verifier-ce-qui-a-bouge.ts`, « ce
  que le lot a changé atteint le niveau 3 »). Il part avec le prochain lot de
  niveau 3 (`TODO.md`).
- **Le même défaut ailleurs** : `git grep -ln "_entreprise-d-essai" -- 'scripts/*-e2e.ts'`,
  3 suites, toutes servies sous `atlas_app`. Les deux autres qui arrêtent un
  dossier (`git grep -ln "arreterLeDossier" -- 'scripts/*-e2e.ts'`,
  `test-facture-a-payer-e2e.ts` et `test-sans-banque-la-suite-e2e.ts`)
  travaillent sur le compte de démonstration, sous le même rôle que leur
  serveur : les deux côtés voient la même chose.
- **Le contrôle sait échouer** : les trois suites rejouées contre l'ancien
  serveur, sur la base où la facture de l'Atelier Démo est restée, rendent
  3 cas rouges dans `corriger` et 1 dans `annulations`. Contre le serveur
  cloisonné, sur cette même base, 9, 4 et 4 cas verts.
- **Rejoué par le vrai lanceur** : `npm run test:e2e -- --seulement
  "test-avoir-et-non-payee,corriger-chez-la-comptable-e2e,annulations-chez-la-comptable-e2e,factures-d-acompte-chez-la-comptable-e2e"`,
  la première laissant la facture qui gênait : 4 suites sur 4.
- **Le rattrapage**, `npx tsx scripts/verifier-ce-qui-a-bouge.ts`, sur
  `a926f09ef`, vert à 18 h 34 (UTC) : types, lint, **775 suites du dépôt sur
  775**, et les 2 suites navigateur touchées par la correction, 2 sur 2. Les 269
  autres suites navigateur n'ont pas été rejouées : leur serveur n'a pas changé.

## La revue indépendante

Le skill `revue-des-oublis`, sur la fusion entière.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait |
|---|---|---|
| Les noms retirés par la fusion : `grep -n "euros(" appli/scripts/factures-d-acompte-au-dossier/exemple.ts` | 1. le générateur de la planche B appelait encore `euros`, parti du PDF | **Corrigé** ; rejoué : `npx tsx appli/scripts/factures-d-acompte-au-dossier/exemple.ts <dossier>`, six PDF |
| Les phrases en double : `git grep -n "reçu avant la facture" -- src` | 2. l'écran de vérification redisait la règle d'`origineDeLAcompte` | **Corrigé** : il l'appelle (`src/app/comptable/[jeton]/Verification.tsx:988`) |
| Les outils en double : `git grep -n "inviterUnComptable(" -- scripts` | 3. l'invitation de la comptable recopiée dans cinq suites | **Corrigé** : `inviterLeCabinet` partout (`scripts/_session-de-la-comptable.ts:39`) |
| Les outils en double : `git grep -n "UPDATE codes_comptables" -- scripts` | 4. `test-acces-comptable-e2e.ts` posait le code à sa façon | **Corrigé** : `poserLeCode`, qui filtre maintenant par adresse et compte la ligne touchée (`scripts/_session-de-la-comptable.ts:25`) |
| Les suites nommées : `git diff-tree -r --cc --name-only --no-commit-id 43466d016 -- scripts` | 5. « ses voisines » n'est pas une liste | **Corrigé** : « Les suites jouées sur la fusion » les nomme, liste tirée de `git grep -l` sur les fichiers croisés |
| Les écrans : `grep -n "npm run voir" docs/lot-batterie-comptable.md` | 6. aucun écran dit regardé | **Regardés** : « Les écrans regardés », par `npm run voir` et `pdftoppm` |
| La mémoire : `grep -n "ATTENDENT SON GO" TODO.md` | 7. `TODO.md` disait la batterie en attente de son go | **Corrigé** : `grep -c "BATTERIE COMMUNE" TODO.md` |
| La mémoire : `git grep -n "lot-batterie-comptable"` | 8. pas d'entrée au `CHANGELOG.md` | **Écrite** (`CHANGELOG.md`, première entrée du 23 décembre) |
| Ce document : `grep -n "^## " docs/lot-batterie-comptable.md` | 9. il manquait la revue, la mesure et la page | **Faits** : `node scripts/md-en-page.mjs docs/lot-batterie-comptable.md` |
| Le document de la session 2 : `git grep -n "_cabinet-de-test\|facturesDAcompteDeLEntreprise"` | 10. il nommait un fichier et une fonction disparus, et un compte périmé | **Corrigé**, commande rejouée : 20 fichiers (`docs/lot-factures-d-acompte-au-dossier.md:80`) |
| Les appelants : `git grep -n "pieceEnMots" -- src` | 11. deux rangées de ce document s'arrêtaient avant l'Excel | **Corrigées** : lues dans `src/lib/excel-du-dossier.ts:153` et `:204` |
| Ce qu'elle n'a pas pu vérifier | les suites, le générateur, les écrans : rien n'a été lancé par elle | joués par la session : `npm run test:e2e -- --seulement "<les 18>"`, `npm run voir`, `npx tsx appli/scripts/factures-d-acompte-au-dossier/exemple.ts <dossier>` (« Les contrôles ») ; la batterie, `npm run verifier:avant-livraison` |

**Trouvé après elle, en regardant l'écran de la comptable** : le 411 d'un
acompte. Le document du lot 2 des acomptes le disait déjà
(`docs/lot-acompte-justifie-la-ligne.md`) et l'avait laissé à la comptable ; le
crayon posé depuis sur ce numéro en faisait une erreur.

## La mesure

- trouvé par la revue : 11
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert, et qui le tranche

| Point | Qui |
|---|---|
| Le compte relatif de `test-factures-d-acompte-chez-la-comptable-e2e.ts`, à remettre en « 1 facture d'acompte » | la prochaine session qui livre un lot de niveau 3 |
| Un dossier arrêté avant la mise en ligne ne garde pas la trace qui permet de le corriger tout seul | à savoir |
| Dans Ma TVA, un règlement de client retiré ou noté après l'arrêt change encore le mois déjà déclaré, barré et expliqué (sa planche du 26 septembre 2026), quand le FEC l'écrit au dossier suivant (`docs/lot-la-comptable-corrige.md`) | lui, sur planche |
| Sa comptable corrige-t-elle aussi le dossier en cours, ou seulement un dossier arrêté | lui |
| La question 14, la facture d'acompte dans le dossier (`appli/soignee/questions-au-comptable.html`) | sa comptable |
