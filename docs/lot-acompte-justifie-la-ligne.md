# La ligne de banque d'un acompte, justifiée par lui (lot 2 de la vague 2, 22 décembre 2026)

## La demande

> Fait tout ce qu'il reste à faire avant de me proposer de jouer une batterie, même les correction.

Ce qui restait, d'après `docs/plan-acomptes-vague-2.md` : le lot 2 (*« La
ligne de banque justifiée par l'acompte. « L'acompte du devis n° X » justifie
la ligne, et le dossier s'arrête sans attendre la facture »*), sur sa décision
du 20 décembre 2026 : *« Elle doit rentrer au relevé de tva et son
justificatif c'est l'acompte »*. Et les corrections ouvertes du lot 1
(`docs/lot-acomptes-tva.md`, « Ce qui reste ouvert »), traitées ici.

## Verdict, point par point

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| La ligne d'un acompte à TVA figée n'attend plus la facture | fait | `ligneAJustifier`, `src/server/repositories/pour-mon-comptable.ts:152` ; la lecture `acompteRecu`, même fichier, `completer` |
| « Acompte du devis n° … » partout où la ligne se nomme | fait | `motDeLAcompte`, `src/lib/pour-mon-comptable.ts` ; le relevé du patron (`preuveDe`), l'écran du comptable (genre `acompte`, `Verification.tsx`), le dossier PDF (`nomDeLaPiece`), l'onglet du cabinet (`motDeLaPiece`) |
| Le dossier s'arrête sans la facture | fait | `refusDuDossierCompose` ne compte plus la ligne (`enAttente`) ; test « la ligne d'un acompte reçu avant sa facture est justifiée par lui » (`scripts/test-dossiers-comptables-db.ts`) |
| La banque ne compte pas l'acompte deux fois | fait | la ligne porte le règlement de l'acompte (`reglementDeLAcompte`, `src/lib/dossier-du-comptable.ts`) : elle n'en écrit que la remise (`montantRemis`, `src/lib/fec-import.ts`) ; FEC : 512 = 60 une fois |
| Relue après l'émission, la ligne garde sa pièce et son numéro « A » | fait | l'acompte passe avant la facture dans `completer` ; une ligne figée dont l'acompte a été retiré se relit acompte (`reponsesALArret`, par l'annulation ou par `reglements_retires.tva_de_l_acompte`) ; test « A 002 » |
| « Ce virement est l'acompte d'un devis, qui le justifie. » | fait | `refusDuVirementConfirme` reçoit `acompteFige` ; une seule lecture pour les deux portes (`refusDuVirementRange`, `src/server/repositories/banque.ts`) |
| Lot 1, (a) « Remettre » un acompte refusé pour sa date | corrigé | `remettrePaiement` ne lit plus que `refusDuMontant` (`src/lib/exigibilite-tva.ts`) |
| Lot 1, (b) l'écart des acomptes au FEC bougeait avec un avoir venu après | corrigé | `ecartDesAcomptes` lit la facture émise, sans ses avoirs |
| Lot 1, (c) le devis qui justifie un acompte partait à l'effacement du client | corrigé | `cequiDoitRester`, `src/server/repositories/donnees-client.ts` : le devis de chaque acompte à TVA figée rejoint `devisAConserver` |

## Ce que la correction a supprimé

- La règle « la ligne d'un acompte attend sa facture » pour l'acompte à TVA
  figée, et le test qui la fixait (`scripts/test-acompte-par-la-banque-db.ts`,
  réécrit : il fixe la règle nouvelle).
- Dans `refusDuPaiement` (lot 1), l'exception `estFige` posée pour
  « Remettre » : `remettrePaiement` lit la borne du montant seule.
- Rien d'autre : un acompte sans TVA figée (sans devis envoyé) garde l'ancienne
  règle, sa réponse « Oui ça me va » du 22 décembre.

## Les inventaires

| Liste | Commande | Nombre |
|---|---|---|
| fichiers du lot (code, tests, mémoire), non commités | `git diff --stat \| tail -1` et `git status --porcelain \| grep '^??'` | 25 fichiers modifiés et ce document ; la migration 0256, du lot 3, sortie du dossier avant le commit (trouvaille 2 de la revue) |
| fichiers de `src/` qui lisent `factureEmise` | `git grep -ln "factureEmise" -- src` | 10 ; 7 lisent aussi `acompteRecu` (`git grep -ln "acompteRecu" -- src`). Les 3 autres : `src/lib/acces-comptable.ts` (ce qui s'ouvre : rien pour un acompte, qui n'a pas de fichier), `src/lib/dossier-du-comptable.ts` (la ligne d'un acompte prend un numéro « A », voulu), `src/server/repositories/chantiers.ts:1380` (une variable homonyme) |
| les portes du refus d'un virement rangé | `git grep -n "refusDuVirementConfirme\|refusDuVirementRange" -- src` | 7 lignes : 2 appels (`banque.ts`, `pour-mon-comptable.ts`), une seule lecture |
| les lecteurs de la catégorie d'une ligne | `git grep -n "categorieDeLaLigneComptable(\|categorieProposee(" -- src` | 5 : les deux appelants passent `acompteRecu` |
| les suites (hors navigateur) qui importent un module de `src/` changé depuis la base des lots 1 et 2 | `BASE=$(git merge-base origin/main HEAD); for f in $(git diff --name-only $BASE -- src \| sed -E 's#\.(ts\|tsx)$##'); do m=${f#src/}; grep -lE "(src/\|@/)${m}\"" scripts/test-*.ts; done \| grep -v -- -e2e \| sort -u` | 153 |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| `LigneDuReleve.acompteRecu`, et `ligneAJustifier` qui le lit | toute porte qui décide « à justifier » passe par `ligneAJustifier` (`git grep -n "ligneAJustifier(" -- src` : la définition et 7 appels) | `git grep -ln "factureEmise\|acompteRecu\|ligneAJustifier" -- src \| wc -l` : 11 fichiers | `npx tsx scripts/test-dossiers-comptables-db.ts` et les 153 suites : vertes ; la règle sans `acompteRecu` : rouge |
| l'acompte passe avant la facture émise dans `completer` | `git grep -n "factureEmise" -- src/server/repositories/pour-mon-comptable.ts` : `reponsesALArret`, l'autre lecture, suit la même règle | `git grep -ln "reponsesALArret" -- src \| wc -l` : 1 | `npx tsx scripts/test-dossiers-comptables-db.ts` (« A 002 ») : vert ; la facture d'abord : rouge |
| `reglementDeLAcompte`, une seule règle pour le règlement et sa ligne | `git grep -n "reglementDeLAcompte(" -- src` : la caisse du dossier et la ligne | `git grep -ln "reglementDeLAcompte\|reglementsEtAcomptesDuDossier" -- src \| wc -l` : 4 | `npx tsx scripts/test-dossiers-comptables-db.ts` (FEC : 512 = 60, 4191 = -50, 44571 = -10) : vert ; la ligne sans règlement : rouge, 512 compté deux fois |
| la relecture d'un acompte retiré par `reglements_retires` | `git grep -n "acompteHt" -- src/server/repositories/pour-mon-comptable.ts` : l'annulation couvre l'acompte que sa facture n'avait pas repris | `git grep -ln "reponsesALArret" -- src \| wc -l` : 1 | `npx tsx scripts/test-dossiers-comptables-db.ts` (« retiré, l'acompte rangé se relit sous sa facture ») : vert ; le retiré ignoré : rouge |
| `refusDuVirementConfirme` prend `acompteFige` | `git grep -n "refusDuVirementConfirme\|refusDuVirementRange" -- src` : 7 lignes, les deux portes par `refusDuVirementRange` | `poserMotif`, `ligneRecue`, la ligne reçue de l'accueil | `npx tsx scripts/test-acompte-par-la-banque-db.ts` : vert |
| le genre `acompte` des pièces (PDF du dossier, écran du comptable) | `git grep -n "\"acompte\"" -- src/server/pdf/dossier-comptable-pdf.ts src/server/dossier-comptable.ts "src/app/comptable/[jeton]"` : 10 lignes, les `switch` tenus exhaustifs par `tsc` | le dossier PDF, `/comptable/[jeton]` | `npx tsc --noEmit` : 0 erreur ; écrans regardés (« Les contrôles ») |
| `cequiDoitRester` garde le devis d'un acompte figé, et le dit | `git grep -n "devisAConserver.add" -- src` : 3 lieux (factures, devis acceptés, acomptes) ; le devis se lit après les deux autres, pour n'être pas dit deux fois | `git grep -ln "apercuSuppressionClient\|effacerClient\|cequiDoitRester" -- src \| wc -l` : 10 | `npx tsx scripts/test-acompte-par-la-banque-db.ts` (l'aperçu nomme le devis) et `npx tsx scripts/test-retention-effacement.ts` (un devis accepté qui porte un acompte se dit une fois) : verts ; sabotés : rouges |
| `refusDuMontant`, `ecartDesAcomptes` (lot 1) | `git grep -n "refusDuMontant(" -- src` : `refusDuPaiement` et `remettrePaiement`, une seule borne | `remettrePaiement`, la saisie, le FEC | `npx tsx scripts/test-exigibilite-tva.ts`, `test-fec-acomptes.ts`, `test-tva-d-un-acompte-db.ts` : verts ; sabotés : rouges |

## Ce qui a été fait autrement, et pourquoi

- **Pour toujours, pas seulement avant l'émission.** Le plan disait « avant la
  facture ». Une ligne rangée par un dossier arrêté sous son devis, relue
  après l'émission sous la facture, perdait son numéro « A » et le dossier
  suivant le redonnait : la ligne reste justifiée par l'acompte, comme la
  migration 0255 l'écrivait déjà (*« sa ligne reste la même après l'émission
  de la facture »*).
- **Le texte change, pas la place** (`CLAUDE.md` §3) : le PDF du dossier et
  l'écran du comptable disent l'acompte là où ils disaient la facture, dans la
  même case. Pas de planche pour cela.
- **Le devis ne s'ouvre pas** depuis la ligne chez le comptable : l'acompte n'a
  pas de fichier. La facture d'acompte (lot 3) en sera un.

## Les contrôles

| Contrôle | Résultat |
|---|---|
| `npx tsc --noEmit` | 0 erreur |
| 153 suites (lots 1 et 2, commande des inventaires), base montée | 153 vertes sur 153 |
| suites navigateur : `acomptes-notes`, `acompte-coche`, `tva-au-paiement`, `dossiers-comptables-e2e`, `pour-mon-comptable-e2e`, `sans-banque-la-suite`, `acces-comptable-e2e`, `verification-comptable-e2e`, `plafond-des-especes`, `avoir-et-non-payee` | 10 sur 10 ; après la revue, `facture-client-supprime`, `fiche-client-e2e`, `importer-pieces` et les cinq du comptable et des acomptes : 9 sur 9 |
| sabotages | 8, tous rouges puis rendus (dont, après la revue, le devis accepté dit deux fois, et l'aperçu muet) |
| écrans regardés | le relevé de décembre (`/termines/comptable/2026-12`) : la ligne « Acompte du devis n° 2026-000001 », 0 à justifier ; le lien du comptable (`/comptable/<jeton>`) : la ligne et sa pièce ouverte, « Acompte du devis, reçu avant la facture » ; le PDF du dossier : « A 001 … Acompte du devis n° 2026-000001, reçu avant la facture » ; son FEC : 512 850, 4191 750, 44571 100 ; après la revue, `/termines/comptable` (rien à justifier), l'aperçu du dossier (« Arrêter et ranger » offert), l'accueil (aucune ligne à répondre), le cabinet (`/comptable/clients/<accès>/en-cours?rangee=banque` : « Le 3 décembre, acompte du devis n° 2026-000001. ») et la feuille de suppression du client (« n° 2026-000001 : Le devis d'un acompte reçu se conserve 10 ans, comme lui. ») |
| Batterie | **pas jouée** : son oui d'abord |

## La revue indépendante

Le skill `revue-des-oublis`, une fois, sur le dossier non commité. Dix
trouvailles et deux doutes.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| `sed -n 258,324p src/server/repositories/donnees-client.ts` | 1. le devis gardé n'était pas dit dans l'aperçu, et un devis accepté qui porte un acompte n'y était plus dit comme accepté | corrigé : le bloc se lit après les devis acceptés et pousse sa pièce « devis-d-un-acompte » ; `npx tsx scripts/test-retention-effacement.ts` et `test-acompte-par-la-banque-db.ts`, sabotés : rouges |
| `git status --porcelain` | 2. la migration 0256 (lot 3) dans le dossier du lot 2 | sortie du dossier avant le commit, elle revient avec le lot 3 : `git status --porcelain \| grep 0256` ne rend rien |
| `sed -n 44420,44423p ARCHITECTURE.md`, `git grep -n "refusDuMontant(" -- src` | 3, 4, 5. `ARCHITECTURE.md` disait « reste au lot 2 », « Remettre » par `refusDuPaiement`, l'écart « soldée » | corrigé : `grep -n "§757\|refusDuMontant" ARCHITECTURE.md` ; §761 ajouté |
| `git diff --stat \| tail -1`, `git grep -n "ligneAJustifier(" -- src` | 6, 7, 8. les nombres des inventaires (21 au lieu de 25, 6 appels au lieu de 7, une commande coupée) | corrigés ; la commande entière (« Les inventaires ») rend 153 suites, jouées toutes : `grep -c VERT RES` = 153 |
| `npm run niveau` | 9. cinq écrans atteints non regardés | regardés tous (`npm run voir -- /termines/comptable`, l'aperçu, l'accueil ; le cabinet et la feuille de suppression par Playwright) : « Les contrôles » |
| `grep -n "lot 3" docs/lot-acompte-justifie-la-ligne.md` | 10. le lot 3 reste à faire | il suit dans cette session, avant de lui proposer la batterie (`docs/plan-acomptes-vague-2.md`, lot 3) |
| ce qu'elle n'a pas pu vérifier : `src/lib/exigibilite-tva.ts:255-290` | un avoir, aux encaissements, sur une facture couverte par ses acomptes figés | joué : `entreesDuReleve` garde 20,00 € à l'acompte (un règlement ordinaire se recalcule à 18,00 €) ; lu : `src/lib/fec-import.ts:159` et `:218`, le 44574 garde le débit de l'avoir. Ma TVA et le FEC disent la même chose ; la loi rend la TVA récupérable au remboursement (CGI 272), que l'appli ne note pas : question 13 à sa comptable, pas décidé ici |
| ce qu'elle n'a pas pu vérifier : `parSaLigne` dans `src/server/dossier-comptable.ts` | le FEC d'une ligne d'acompte payée par virement | joué : `npx tsx scripts/test-dossiers-comptables-db.ts`, 512 = 60 une fois ; et le FEC du compte de démonstration : 512 = 850 une fois |

## La mesure

- trouvé par la revue : 9 (les trouvailles 1 à 9 ; la dixième est la suite du travail)
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert, et qui le tranche

| Point | Qui |
|---|---|
| Le résumé du PDF range la ligne sous « 411 Les paiements des clients » alors que le FEC crédite le 4191 par le règlement : comme pour toute ligne qui remet un règlement (le chèque crédite le 5112) | **réglé le 23 décembre 2026** : la ligne se range en « Acomptes reçus », 4191 (`docs/lot-batterie-comptable.md`) |
| Le lot 3, la facture d'acompte | nous, ensuite |
| Question 13 : l'avoir sur une facture couverte par ses acomptes, aux encaissements | sa comptable |
| La feuille de suppression dit « Ses devis … seront détruits » sous un devis gardé ; déjà ainsi pour un devis accepté gardé (`FeuilleSuppressionClients.tsx`) | lui, si la phrase le gêne : c'est un choix de mots |
| La batterie, puis `main` | lui : son oui |
