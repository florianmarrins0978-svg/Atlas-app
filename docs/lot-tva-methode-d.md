# TVA : d'abord le taux le plus haut, en réglage (27 décembre 2026)

La méthode D de la planche `appli/soignee/tva-acomptes-a-part.html`, codée,
avec son réglage dans « Mon entreprise ». Le document de la planche :
`docs/lot-planche-tva-acomptes-a-part.md`.

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| le réglage dans Mon entreprise | **fait** | « Un acompte ou un règlement paie » : « Chaque taux, à proportion » (le défaut, celui d'avant) ou « D'abord le taux le plus haut » (`src/app/reglages/MethodeDesTaux.tsx`, `entreprises.methode_des_taux`, migration 0268) ; regardé à l'écran ; `test-methode-des-taux-e2e.ts` le coche, le recharge, revient à la proportion |
| une facture à deux taux, d'abord la part à 20 % | **fait, au centime** | `partsDAbordLePlusHaut` (`src/lib/methode-des-taux.ts`) : dans l'ordre où l'argent entre, le taux le plus haut d'abord, le dernier règlement ramène chaque taux à ce que la facture imprime ; 300 tirages au hasard (`test-methode-des-taux.ts`), 1 500 dossiers (`test-fec-au-hasard.ts`), 0 écart |
| les acomptes aussi | **fait** | `partsDeLAcompte` suit le réglage du jour reçu et le fige (`tva_de_l_acompte.methode`) ; la facture qui suit finit dans le même ordre, même s'il est revenu à la proportion entre-temps (`methodeDeLaFacture`) ; cas en base |
| la facture d'acompte nomme sa part | **fait** | « Acompte sur la part à 20 % du devis n° … » (`lignesDeLaFactureDAcompte`, `src/lib/facture-d-acompte.ts`), lu dans le PDF composé (`test-methode-des-taux-db.ts`, dernière section) |
| expliquer pourquoi un règlement a deux taux | **fait** | la phrase au toucher (`pourquoiCesTaux`) : « Il finit la part à 20 % de la facture (720,00 €), payée en premier, puis commence la suivante. », vue à l'écran ; le règlement qui solde : « Il solde la facture, taux par taux. » |
| les acomptes à part, chaque règlement sous sa facture | **fait** | la page TVA collectée (`src/app/termines/tva/collectee/page.tsx`) : « Factures » puis « Acomptes reçus », chaque règlement sous sa facture avec ses taux ; vue à l'écran (Garnier, trois règlements ; Lambert, son acompte à 20 %) |
| tous les montants en gras | **fait** | `TableauCalculette.tsx` (les deux pages qui le montent) ; vu sur la collectée, et sur la déductible avec un achat posé pour la regarder (240,00 € et 40,00 €, le total 480,00 € et 80,00 €) |
| changer d'avis ne réécrit rien de déclaré | **vrai** | la facture fige sa méthode à l'émission, l'acompte le jour reçu ; corrigé, un acompte garde la sienne ; cas en base « Revenu à la proportion » et « Corrigé après un changement de réglage » |
| le relevé, le FEC et le dossier disent les mêmes parts | **vrai** | une seule lecture de la méthode (`tauxDesFactures`) et des parts portées par chaque ligne du relevé (`repartition`) ; `test-dossier-trois-fichiers.ts`, `test-fec-acomptes.ts`, les 12 suites en base qui composent un dossier |
| la facture de solde reprend l'acompte à son taux | **pas fait, sa décision** | le papier le reprend en TTC (`src/server/pdf/facture-pdf.ts`) ; sa réponse : « ce que les impôts vont voir, c'est que l'acompte de 30% de la somme totale du devis a été payé à 513 €, et que à la fin, dans la TVA, s'il fait le calcul, il va voir que les 513 € plus la facture acquittée sur l'ensemble, toute la TVA a été payée ». Le taux de l'acompte est sur sa facture d'acompte |

## Ce que la correction a supprimé

- La relecture des lignes des factures et des avoirs pour le dossier
  (`ventes-du-dossier.ts`) : il lit `tauxDesFactures` et `avoirsDesFactures`,
  les lectures du relevé ; et `categoriesDeLaFacture` lu à part par
  `piecesDuReleve`, qui devient pur et synchrone (les parts viennent avec les
  lignes du relevé).
- Dans le dossier du comptable, quatre valeurs devinées pour une entreprise
  absente (`entreprise?.tvaExigibilite ?? "encaissements"`, le nom vide, le
  SIRET nul, `MOIS_FIN_PAR_DEFAUT`) : `lEntrepriseDuDossier` lève.
- Dans le réglage de l'exigibilité, la liste des choix écrite à la main et le
  `catch` qui revenait en silence à la valeur reçue à l'ouverture : le réglage
  passe par `ChoixEnPhrases`, et l'erreur remonte.
- Les copies locales du test « non nul » (`utile`, trois fois) et de « a, b et
  c » (`enListe` dans `attestation-fiscale.ts`), et la copie locale
  `repartir` de `tva-par-taux.ts`, qui sort de la dette des doublons
  (`scripts/_doublons.mjs`).

## Ce qui a été fait autrement, et pourquoi

| Ce qui était attendu | Ce qui a été fait | Pourquoi |
|---|---|---|
| la D pour lui | un réglage, à proportion par défaut ; il coche la D lui-même | `CLAUDE.md` § 3 : une règle qui dépend de la situation devient un réglage. La planche le disait : sa comptable valide avant qu'il coche (question 15) |
| repasser les factures en base quand il change d'avis | la méthode d'une facture se lit : la sienne, ou celle de ses acomptes si l'un a payé d'abord le taux le plus haut (`methodeDeLaFacture`) | une migration de données sur des factures émises contredirait le déclencheur 0209 ; la lecture garde chaque taux sur son papier |
| retirer un acompte ne change rien | la méthode suit les acomptes présents (trouvaille 3, écartée) | retirer un acompte repartageait déjà les règlements avant le lot ; un cas en base prouve que les taux retombent sur la facture |

## La demande

Sur la planche, ses choix :

> Une facture à deux taux je choisis la D
> Et pour les accompte je veux que tu fasse aussi la D
> Met tout les montant en gras

Puis :

> Oui code la D avec le réglage

Et la veille, ce qui a mené à la planche :

> Ok mais maintenant il faut expliquer pq il y a deux tva sur un paiement Et va vérifier que ça soit vraiment cette méthode là qu'il faut faire je te donne accès à tout les sites que tu veux regarde peux être aussi comment font les autres appli Pask si on fait un accompte a 20 et a la fin l'ensemble de la facture on régule ça peux être plus simple et plus compréhensible pour les utilisateurs

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot | `git diff --name-only origin/main` (après la fusion de `main` et les corrections de la revue, avant la page de ce document) | 48 |
| fichiers de code du lot | `git diff --name-only origin/main \| grep -cE '^(src\|scripts\|drizzle)/'` ; s'y ajoutent `appli/scripts/annulations-sur-le-pdf/exemple.ts` (un exemple qui compose un dossier), la question 15, ce document et la mémoire du dépôt | 40 |
| écrans atteints | `npm run niveau` | 88 |
| fichiers qui nomment `entreesDuReleve` | `grep -rlw entreesDuReleve src scripts appli --include=*.ts --include=*.tsx --include=*.mts` | 10 |
| … `partsDesReglements` (le partage d'un règlement) | `grep -rlw partsDesReglements src scripts appli --include=*.ts --include=*.tsx --include=*.mts` | 5 |
| … `partsDeLAcompte` (le partage d'un acompte reçu) | `grep -rlw partsDeLAcompte src scripts appli --include=*.ts --include=*.tsx --include=*.mts` | 7 |
| … `regrouperParPiece` et `piecesDuReleve` (les pièces de la page) | `grep -rlw regrouperParPiece src scripts appli --include=*.ts --include=*.tsx --include=*.mts`, puis `grep -rlw piecesDuReleve src scripts appli --include=*.ts --include=*.tsx --include=*.mts` | 5 et 6 |
| … `tauxDesFactures` (la seule lecture de la méthode et des taux d'une facture) | `grep -rlw tauxDesFactures src scripts appli --include=*.ts --include=*.tsx --include=*.mts` : `paiements-facture.ts` (le relevé, l'annulation d'un règlement) et `ventes-du-dossier.ts` (le FEC, le dossier) | 2 |
| … `methodeDesTauxDans` et `methodeDesTauxDe` (le réglage lu) | `grep -rlw methodeDesTauxDans src scripts appli --include=*.ts --include=*.tsx --include=*.mts`, puis `grep -rlw methodeDesTauxDe src scripts appli --include=*.ts --include=*.tsx --include=*.mts` | 2 et 3 |
| … `lignesDeLaFactureDAcompte` | `grep -rlw lignesDeLaFactureDAcompte src scripts appli --include=*.ts --include=*.tsx --include=*.mts` : `factures-d-acompte.ts`, `facture-d-acompte.ts`, `test-methode-des-taux.ts`, et un commentaire de `exigibilite-tva.ts` | 4 |
| … `ChoixEnPhrases` et `useChoixEnregistre` (la liste et le geste des deux réglages de la TVA) | `grep -rlw ChoixEnPhrases src scripts appli --include=*.ts --include=*.tsx --include=*.mts`, puis `grep -rlw useChoixEnregistre src scripts appli --include=*.ts --include=*.tsx --include=*.mts` | 3 et 3 |
| … `porteUnMontant` (le test « non nul », écrit une fois) | `grep -rlw porteUnMontant src scripts appli --include=*.ts --include=*.tsx --include=*.mts` | 3 |
| … `enListe` (« a, b et c ») | `grep -rlw enListe src scripts appli --include=*.ts --include=*.tsx --include=*.mts` ; `jour.ts` y figure pour sa copie locale du même nom, inventoriée | 4 |
| … `methodeDeLAcompte` | `grep -rlw methodeDeLAcompte src scripts appli --include=*.ts --include=*.tsx --include=*.mts` | 3 |
| écrans qui composent ou rendent le dossier du comptable (`lEntrepriseDuDossier`) | `grep -rlw "composerLeDossier\|emporterLeDossier" src --include=*.ts --include=*.tsx` | 8 |
| suites en base qui composent un dossier | `ls scripts/*-db.ts \| xargs grep -l "composerLeDossier\|arreterLeDossier\|dossier-comptable\""`, toutes dans les 62 | 12 |
| … `avoirsDesFactures` et `apresAvoirs` (l'avoir porte désormais ses taux) | `grep -rlw avoirsDesFactures src scripts appli --include=*.ts --include=*.tsx --include=*.mts`, puis `grep -rlw apresAvoirs src scripts appli --include=*.ts --include=*.tsx --include=*.mts` | 6 et 6 |
| lecteurs de la TVA figée d'un acompte | `grep -rln "tvaDeLAcompte\|tva_de_l_acompte" src --include=*.ts --include=*.tsx` | 7 |
| tables sous FORCE RLS que 0268 touche | `grep -rn "FORCE ROW LEVEL SECURITY" drizzle/ \| grep -E "entreprises\|factures"` : `factures` l'est ; 0268 n'y écrit aucune ligne (`ADD COLUMN … DEFAULT`) | 1 |
| suites en base qui passent par une porte touchée | `ls scripts/*-db.ts \| xargs grep -lE 'tvaDeLaPeriode\|noterPaiement\|noterAcompteDuChantier\|emettreFacture\|cocherAcompte\|genererFec\|dossierDuComptable\|ventesDuDossier\|creerAvoir\|retirerPaiement\|facturesEnAttente\|piecesDuReleve\|factureDAcompte'`, plus les 6 suites du lot qui ne finissent pas en `-db` ou que l'expression manque (`test-apres-l-arret`, `test-dossier-simule-db`, `test-facture-pdf`, `test-libelle-sans-limite-pdf`, `test-papier-devis-facture`, `test-migration-0268-base-habitee`) | 62 |
| suites navigateur des écrans touchés | `ls scripts/*-e2e.ts \| xargs grep -lE 'reglages/identite'` (8), `… 'tva/collectee\|ligne-calculette\|reglement-calculette'` (5), `… '"/termines/tva["?]\|/termines/tva\`\|termines/tva\$'` (22), puis, après la revue, `… 'factures/acompte\|facture-d-acompte\|termines/comptable\|/comptable/'` et `ls scripts/*-e2e.ts \| grep acompte` (les écrans qui notent un acompte, font sa facture ou montrent le dossier), sans doublon | 44 |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| le partage d'un règlement : `partsDesReglements` suit la méthode de la facture ; sous `taux_haut`, `partsDAbordLePlusHaut` (`src/lib/methode-des-taux.ts`) | le même partage pour l'acompte reçu avant sa facture : `partsDeLAcompte` le suit aussi (`grep -n "partsDAbordLePlusHaut" src/lib/exigibilite-tva.ts` : 2 appels) ; l'émission aux débits (`ceQueLEmissionDeclare`) prend les restes exacts | `grep -rlw partsDesReglements src scripts` : le relevé (`entreesDuReleve`), `enAttenteDeReglement`, l'annulation d'un règlement (`tvaDueDuReglement`), le FEC et le dossier (`dossier-du-comptable.ts`) | `npx tsx scripts/test-methode-des-taux.ts` (22 cas, dont 300 tirages), `test-exigibilite-tva.ts`, `test-fec-au-hasard.ts` (1 500 dossiers, D tirée au hasard, 0 écart), `test-fec-acomptes.ts`, `test-dossier-trois-fichiers.ts`, `test-ecritures-correctives.ts` ; en base `test-methode-des-taux-db.ts` (16 cas), `test-paiements-facture-db.ts`, `test-dossier-simule-db.ts` |
| la méthode d'une facture : figée à son émission (`factures.methode_des_taux`), sauf quand un de ses acomptes a déjà payé d'abord le taux le plus haut (`methodeDeLaFacture`) | la méthode lue une seule fois : `grep -n "methodeDesTaux\b" src/server/repositories/*.ts` rend le réglage lu et écrit, l'émission (`factures.ts:2812`) et la lecture de `tauxDesFactures`, rien d'autre | `tauxDesFactures` : le relevé, l'annulation, le FEC et le dossier (`grep -rlw tauxDesFactures src`) ; l'émission : `emettreFacture`, `ls scripts/*-db.ts \| xargs grep -l emettreFacture \| wc -l` : 51 suites, toutes dans les 62 | `test-methode-des-taux-db.ts`, cas « la facture émise après le retour finit dans l'ordre de son acompte », vu rouge sans `methodeDeLaFacture`, et « retiré après l'émission, la facture repart à proportion et tombe juste une fois soldée » ; les 62 suites en base |
| le relevé : chaque ligne porte sa répartition (`repartition: { parts } \| { poids }`) et sa phrase (`pourquoi`) ; `piecesDuReleve` devient pur | aucune autre lecture ne répartit une ligne : `grep -rnw categoriesDe src` : 0 (l'ancienne relecture des taux dans `piecesDuReleve`) ; la liste « Vos factures » de Ma TVA prend les mêmes pièces (`src/app/termines/tva/page.tsx`, une ligne) | `grep -rlw piecesDuReleve src scripts` : les deux pages, `test-tva-par-taux-db.ts`, `test-tva-d-un-acompte-db.ts`, `test-methode-des-taux-db.ts` | `test-tva-par-taux.ts` (19 cas), `test-surligner-le-papier.ts`, en base `test-tva-par-taux-db.ts` et `test-tva-d-un-acompte-db.ts` sous `atlas_app` ; les 28 suites navigateur |
| l'avoir porte ses taux (`parTaux`, `categoriesDeLAvoir`) : un règlement se partage sur ce qui reste | `ventes-du-dossier.ts` relisait les lignes de l'avoir pour le dossier : supprimé, il lit `avoirsDesFactures` (`grep -rn "lignesAvoir" src/server/repositories/ventes-du-dossier.ts` : 0) | `grep -rlw avoirsDesFactures src scripts` : 6 fichiers | `test-avoirs-db.ts` (9), `test-rectifications-db.ts` (20), `test-dossiers-comptables-db.ts` (40), `test-attestation-fiscale.ts` |
| la facture d'acompte nomme sa part (« Acompte sur la part à 20 % du devis n° … ») | le libellé d'un acompte s'écrit à un seul endroit : `grep -rn '`Acompte sur' src --include=*.ts --include=*.tsx` : 3 lignes, toutes dans `src/lib/facture-d-acompte.ts` | `grep -rlw lignesDeLaFactureDAcompte src scripts` : `factures-d-acompte.ts`, `facture-d-acompte.ts`, deux suites | `test-methode-des-taux-db.ts` (le PDF lu : libellé, 427,50 / 85,50 / 513,00), `test-facture-d-acompte-db.ts`, `test-acompte-coche-db.ts` |
| la migration 0268 : deux colonnes `NOT NULL DEFAULT 'proportion'` et leurs `CHECK` | aucun `UPDATE` : rien n'est réécrit, ni sous FORCE RLS ni ailleurs (`grep -v "^--" drizzle/0268_methode_des_taux.sql \| grep -ci update` : 0 ; les deux mentions sont des commentaires) | `grep -rn "methodeDesTaux" src/server/db/schema.ts` : `entreprises` et `factures` | `npx tsx scripts/test-migration-0268-base-habitee.ts` (5 sur 5, base habitée sous FORCE RLS avec le déclencheur de 0209 ; vu rouge sur une migration dégradée) ; appliquée à la base montée |
| le réglage dans Mon entreprise (`MethodeDesTaux.tsx`, `reglerMethodeDesTauxAction`) | les autres réglages de la TVA du même écran (`grep -n "Exigibilite\|Periodicite" src/app/reglages/identite/page.tsx`) gardent leur place ; le nouveau vient après eux | l'écran `/reglages/identite` ; `grep -rlw reglerMethodeDesTauxAction src` : son composant | `test-methode-des-taux-e2e.ts` (5 sur 5, vu rouge sur l'état dégradé) ; les 8 suites navigateur de l'écran ; regardé (`npm run voir -- /reglages/identite --large`) |
| la page TVA collectée : les acomptes à part, chaque règlement sous sa facture, sa phrase au toucher, les montants en gras (`TableauCalculette`, `collectee/page.tsx`) | `grep -rlw TableauCalculette src/app` : la déductible le monte aussi, ses pièces sans règlements ni détail ; ses montants passent en gras, comme le plan de la planche le voulait (« pour les deux pages qui le montent ») | la collectée, la déductible, `piece-de-la-correction.ts` | `test-methode-des-taux-e2e.ts`, `test-tva-collectee-par-facture-e2e.ts`, `test-tva-calculette-e2e.ts`, `test-corriger-chez-la-comptable-e2e.ts` ; regardée (`npm run voir -- /termines/tva/collectee --large`, et le règlement à deux taux touché) |
| `exigibiliteDe` et `methodeDesTauxDans` : plus de défaut deviné quand l'entreprise ne se lit pas | le même défaut deviné ailleurs dans le fichier : `grep -n '?? "' src/server/repositories/paiements-facture.ts` : 4 lignes, toutes `saisie.montant ?? ""` avant `montantRecuAEcrire`, qui refuse le vide : pas un défaut deviné | `grep -rlw exigibiliteDe src scripts` : 4 fichiers | `test-paiements-facture-db.ts`, `test-tva-par-taux-db.ts` ; une entreprise introuvable : pas vérifié (il faudrait un contexte qui ne lit pas sa propre entreprise) |
| la phrase du règlement qui solde (`pourquoiCesTaux` reçoit `solde`, que `partsDesReglements` rend) | la même phrase pour un acompte : il ne solde jamais son devis (`pourquoiDeLAcompte`, `solde: false`) | `grep -rlw pourquoiCesTaux src scripts` : 5 fichiers | `npx tsx scripts/test-methode-des-taux.ts`, cas « le règlement qui solde finit toutes les parts », par `entreesDuReleve`, vu rouge sans la correction |
| corrigé, un acompte garde sa méthode (`tvaAuJourRecu` reçoit l'acompte corrigé, `methodeDeLAcompte`) | les quatre appels de `tvaAuJourRecu` (`grep -n "tvaAuJourRecu(" src/server/repositories/paiements-facture.ts`) : deux corrections, qui passent l'acompte ; deux acomptes neufs, `null` | la correction d'un règlement posé sur un brouillon (`majReglementRecu`) et celle d'un acompte noté (`corrigerAcompteDuChantier`) | `test-methode-des-taux-db.ts`, deux cas, vus rouges sans la correction ; `test-acomptes-notes-db.ts`, `test-acompte-par-la-banque-db.ts`, `test-acompte-coche-db.ts` |
| une seule liste et un seul geste pour les deux réglages de la TVA (`ChoixEnPhrases`, `useChoixEnregistre`) | le même geste « choisir puis revenir » dans `PeriodiciteTva.tsx` : il revient à la valeur d'avant et affiche ce que la base rend, sur `ChoixEnMots` ; pas le même défaut, laissé (`grep -rn "setChoisie(actuelle)" src` : 0) | `ExigibiliteTva.tsx`, `MethodeDesTaux.tsx` (`grep -rlw ChoixEnPhrases src`) ; l'écran Mon entreprise | les 8 suites navigateur de `/reglages/identite` ; regardé (`node voir/reglage.mjs`, les deux réglages) |
| le dossier du comptable exige son entreprise (`lEntrepriseDuDossier`) | `git grep -n 'tvaExigibilite ??' -- src` : 0 ; reste le motif `e?.moisFinExercice ?? MOIS_FIN_PAR_DEFAUT` sur deux écrans, sur une colonne `NOT NULL` (`git grep -n "moisFinExercice ??" -- src`) : hors du lot, dans « Ce qui reste ouvert » | `grep -rlw "composerLeDossier\|emporterLeDossier" src` : 8 fichiers | les 12 suites en base qui composent un dossier, dans les 62 ; `test-dossiers-comptables-e2e`, `test-pour-mon-comptable-e2e`, `test-verification-comptable-e2e` |
| le test « non nul » (`porteUnMontant`) et « a, b et c » (`enListe`) écrits une fois | `git grep -n "isZero() \|\| !" -- src/lib` : 0 ; `git grep -n 'slice(0, -1).join(", ")' -- src` : 11 copies d'avant le lot, inventoriées dans `docs/doublons-et-rustines.md` | `exigibilite-tva.ts`, `tva-par-taux.ts`, `methode-des-taux.ts`, `attestation-fiscale.ts` | `test-attestation-fiscale.ts`, `test-tva-par-taux.ts`, `test-exigibilite-tva.ts`, `test-methode-des-taux.ts` |
| l'intertitre sur la première pièce de son bloc (`collectee/page.tsx`) | la déductible n'a pas d'intertitre (`grep -n intertitre src/app/termines/tva/deductible/page.tsx` : 0) | `grep -rln intertitre src/app/termines/tva` : la page collectée, et `TableauCalculette.tsx` qui le pose | `test-methode-des-taux-e2e.ts` (intertitres « Factures » puis « Acomptes reçus ») ; une autoliquidation avec un acompte : pas vérifié à l'écran (la démonstration n'en a pas) |

## La revue indépendante

Le skill `revue-des-oublis`, sur le lot commité (`2868b2550`, fusionné avec
`main` en `4bed378e2`), une fois la demande, les inventaires et « ce que chaque
modification peut casser ailleurs » écrits. 14 trouvailles, chacune relue dans
le code ; onze corrigées, deux laissées à lui parce qu'elles changent un papier
(`CLAUDE.md` § 3 bis), une écartée avec sa raison. La commande est celle de son
rapport.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| sa demande, phrase par phrase (`grep -n "commence la suivante\|solde" scripts/test-methode-des-taux.ts`, `sed -n 76,84p src/lib/methode-des-taux.ts`) | 1. le règlement qui solde une facture à deux taux disait « il finit la part à 20 %, puis commence la suivante » : il ne commence rien, il solde | vrai, lu dans `methode-des-taux.ts:168` : `pourquoiCesTaux` reçoit `solde`, que `partsDesReglements` rend ; « Il solde la facture, taux par taux. » ; cas pur vu rouge puis vert |
| les appelants (`sed -n 1053,1069p;1236,1246p;1553,1561p src/server/repositories/paiements-facture.ts`) | 2. corrigé, un acompte se refigeait sous le réglage du jour, alors que l'écran promet que les règlements reçus gardent leur TVA | vrai, lu dans `paiements-facture.ts:1244` et `:1559` : `tvaAuJourRecu` reçoit l'acompte corrigé et garde sa méthode (`methodeDeLAcompte`) ; deux cas en base vus rouges puis verts |
| les appelants (`sed -n 196,232p;625,640p;786,800p src/server/repositories/paiements-facture.ts`) | 3. retirer ou remettre un acompte change la méthode que la lecture donne à sa facture | **écarté** : retirer un acompte repartageait déjà les règlements avant le lot (la branche à proportion part de « net moins acomptes », `exigibilite-tva.ts`) ; la règle de lecture garde chaque taux sur son papier ; un cas en base le prouve (« L'acompte retiré », décembre : 120,00 € et 90,00 €, ceux de la facture) |
| sa demande (`git diff origin/main...HEAD --stat \| grep facture-pdf`, `sed -n 143,147p docs/lot-planche-tva-acomptes-a-part.md`) | 4. la planche promettait que la facture de solde reprendrait l'acompte à son taux ; elle le reprend en TTC | vrai, lu dans `src/server/pdf/facture-pdf.ts` (l'acompte déduit en TTC) ; posé à lui : **pas besoin**, le taux de l'acompte est sur sa facture d'acompte et la TVA de la facture, taux par taux, est payée en entier (sa réponse, le 27 décembre 2026) ; la réserve retirée de la question 15 |
| sa demande (`grep -n -o "Les règlements déjà reçus gardent[^<]*" appli/soignee/tva-acomptes-a-part.html`) | 5. le réglage ne disait pas les mots de la planche | vrai : « Les règlements déjà reçus gardent leur TVA. Votre comptable valide ce choix. » (`MethodeDesTaux.tsx`) ; regardé à l'écran |
| la mémoire du dépôt (`grep -n "taux le plus haut\|0268\|methode-des-taux" CHANGELOG.md TODO.md ARCHITECTURE.md HANDOVER.md`, vide) | 6. ni `CHANGELOG.md`, ni `TODO.md` (lignes 68 et 69 périmées), ni `ARCHITECTURE.md:44665`, ni `HANDOVER.md:1733` | vrai : l'entrée du 27 décembre, `TODO.md` (les deux lignes barrées, une tâche pour la batterie et les deux papiers), `ARCHITECTURE.md` (le renvoi de §760 et §780), `HANDOVER.md` (la règle des parts) ; `node scripts/verifier-memoire.mjs` vert |
| la mémoire du dépôt (`sed -e 's/<[^>]*>/ /g' appli/soignee/questions-au-comptable.html \| grep -n "Cause répartit\|Tout au taux"`) | 7. la question 15 décrivait l'état d'avant | vrai : elle décrit les deux réglages, son choix, la facture d'acompte qui nomme sa part, et demande de valider la D (`appli/soignee/questions-au-comptable.html#q15`) ; la commande ne rend plus rien |
| le même défaut ailleurs (`git grep -n 'tvaExigibilite ??' -- src`) | 8. le dossier du comptable devinait le régime d'une entreprise absente (`dossier-comptable.ts:281`) | vrai : `lEntrepriseDuDossier` lève, plus de régime ni de mois deviné ; la commande ne rend rien ; le même motif sur deux écrans, d'avant le lot, dans « Ce qui reste ouvert » |
| un écran touché non regardé (`npm run niveau`, `grep -n "npm run voir" docs/lot-tva-methode-d.md`) | 9. le document disait la déductible « inchangée » ; elle passe en gras, sans avoir été regardée | vrai, lu dans `TableauCalculette.tsx:119` : le document le dit ; la déductible regardée (`npm run voir -- /termines/tva/deductible --large`) avec un achat posé pour cela : les montants y sont en gras |
| les suites des écrans touchés (`ls scripts/*-e2e.ts \| xargs grep -lE 'factures/acompte\|facture-d-acompte\|termines/comptable\|/comptable/'`) | 10. les écrans qui notent un acompte, font sa facture ou montrent le dossier n'étaient pas joués | vrai, la commande et `ls scripts/*-e2e.ts \| grep acompte` rendaient 16 suites hors de la liste : 44 en tout, jouées (« Les contrôles ») |
| les inventaires rejoués (`ls scripts/*-db.ts \| xargs grep -l emettreFacture \| wc -l`, `grep -rlw lignesDeLaFactureDAcompte src scripts`) | 11. « 34 » sans commande ; `lignesDeLaFactureDAcompte` nommée par une suite, pas deux | vrai, la commande rendait 51 : le document le dit avec elle ; `grep -rlw lignesDeLaFactureDAcompte src scripts` rend `factures-d-acompte.ts`, `facture-d-acompte.ts`, `test-methode-des-taux.ts` et un commentaire de `exigibilite-tva.ts` |
| un doublon, nom et calcul (`git grep -n "isZero() \|\| !" -- src/lib`, `git grep -n 'slice(0, -1).join(", ")' -- src/lib`, `diff` des deux réglages) | 12. la liste des choix et son geste recopiés du réglage voisin ; le test « non nul » écrit trois fois ; « a, b et c » écrit une fois de plus | vrai : `ChoixEnPhrases` et `useChoixEnregistre` ; `porteUnMontant` ; `enListe` (`src/lib/en-liste.ts`), les onze copies d'avant le lot dans `docs/doublons-et-rustines.md` |
| un écran touché (`sed -n 112,155p src/app/termines/tva/collectee/page.tsx`) | 13. une autoliquidation sans facture du patron laissait le bloc des factures sans intertitre | vrai : l'intertitre se pose sur la première pièce de son bloc (`sous`) |
| sa demande (`grep -n "exigibilite\|methode" src/server/pdf/dossier-comptable-pdf.ts`) | 14. le dossier dit le régime de TVA, pas la méthode des taux | vrai, lu dans `src/server/pdf/dossier-comptable-pdf.ts:1006-1010` : le registre des ventes dit l'exigibilité, pas la méthode ; une ligne de plus sur un papier se dessine d'abord ; **à lui** (« Ce qui reste ouvert ») |
| ce qu'elle n'a pas pu vérifier | les écrans à l'œil ; la gravité de la trouvaille 3 ; le `throw` du réglage ; `tsc` et les suites ; les pourcentages à trois taux | joué : le réglage, la page collectée et la déductible regardés ; la trouvaille 3 par un cas en base ; le geste partagé relance l'erreur après être revenu au choix d'avant (`useChoixEnregistre`) ; `tsc` et les suites (« Les contrôles ») ; les pourcentages : **un défaut**, trois tiers disaient « 33 %, 33 %, 33 % », corrigé par la répartition qui tombe juste (`repartirAuProrata`), cas pur vu rouge puis vert |

## Les contrôles, avec leurs chiffres

- `npx tsc --noEmit -p .` : 0 erreur, après la dernière correction.
- Suites pures et gardes, après la dernière correction : 23 sur 23, toutes
  celles qui lisent les règles de la TVA
  (`ls scripts/test-*.ts \| grep -v -- "-db.ts\|-e2e.ts" \| xargs grep -lE "tva-par-taux\|methode-des-taux\|exigibilite-tva\|avoir\""`)
  et les gardes `test-pas-de-doublon` (après la dette baissée d'un nom),
  `test-pas-de-code-mort`, `test-couches`, `test-pas-de-pansement`,
  `test-aucun-tiret` ; avant elle, aussi `test-chartes-lisibles` (17),
  `test-chiffre-dans-la-case`, `test-aucune-fleche`, `test-nom-cause`,
  `test-toujours-un-retour` (557 écrans), `test-une-seule-recherche`,
  `test-todo-sans-titre-menteur`, `test-fec-au-hasard` (1 500 dossiers,
  0 écart), `test-dossier-trois-fichiers` (32).
- En base, sous `atlas_app` : les 62 suites qui passent par une porte touchée,
  62 sur 62, après les corrections de la revue ; après l'arrondi des
  pourcentages, `test-methode-des-taux-db` (16 cas), `test-tva-par-taux-db`
  (7) et `test-tva-d-un-acompte-db`, 0 échec.
- Navigateur : les 44 suites des écrans touchés, 44 sur 44, sur le lot entier
  (`eb88666db`), dont `test-methode-des-taux-e2e` (5 cas).
- Vus rouges sur l'état dégradé : le retour à la proportion après un acompte
  payé d'abord au taux le plus haut (sans `methodeDeLaFacture`) ; la phrase du
  règlement qui solde ; les deux acomptes corrigés ; les pourcentages à trois
  taux (« 33 %, 33 %, 33 % »).
- Écrans regardés : Mon entreprise (les deux réglages, les mots de la planche),
  TVA collectée (Garnier, ses trois règlements et leurs taux, la phrase au
  toucher ; Lambert sous « Acomptes reçus »), TVA déductible (le gras).
- Après la fusion de `main` (`89f012e81`, dont la 0265 qui fige le nom de
  l'émetteur sur la facture d'acompte, à côté de la ligne qui nomme sa part) :
  `tsc` 0 erreur ; `test-methode-des-taux`, `test-facture-d-acompte-db`,
  `test-methode-des-taux-db`, `test-migration-0268-base-habitee`,
  `test-migration-0267-base-habitee`, `test-tva-d-un-acompte-db`,
  `test-pas-de-doublon`, `test-pas-de-code-mort`, `test-couches` : 9 sur 9 ;
  navigateur `test-facture-d-acompte-e2e`,
  `test-factures-d-acompte-chez-la-comptable-e2e`, `test-methode-des-taux-e2e` :
  3 sur 3.
- `npm run niveau` : niveau 3 (la TVA), qui exige
  `npm run verifier:avant-livraison`, sur son « oui ».

## La mesure

- trouvé par la revue : 15 (ses 14 trouvailles, et l'arrondi des pourcentages, trouvé en jouant ce qu'elle n'avait pas pu vérifier) ; avant elle, le retour à proportion après un acompte payé d'abord au taux le plus haut, trouvé en écrivant les cas en base
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert

| Point | Qui le tranche |
|---|---|
| ~~le dossier du comptable ne dit pas la méthode des taux (`src/server/pdf/dossier-comptable-pdf.ts`) ; sa demande : *« Pour la 2, tu peux me faire la planche »* (`appli/soignee/dossier-dit-la-methode.html`)~~ | tranché : sa réponse « A », codée sur cette branche (`docs/lot-dossier-dit-la-methode.md`) |
| la D validée par sa comptable (question 15, `appli/soignee/questions-au-comptable.html#q15`), puis cochée par lui dans Mon entreprise | sa comptable, puis lui |
| `e?.moisFinExercice ?? MOIS_FIN_PAR_DEFAUT` sur Mon entreprise (`src/app/reglages/identite/page.tsx:87`, tout le formulaire lit `e?.…`) et Pour mon comptable (`src/app/termines/comptable/page.tsx:206`) : une entreprise absente y donnerait un formulaire vide ou décembre, d'avant le lot et hors de ses écrans de TVA | une session, s'il veut un lot |
| les onze copies de « a, b et c » d'avant le lot (`docs/doublons-et-rustines.md`) | une vague des doublons |
| la batterie du niveau 3 (`npm run verifier:avant-livraison`), puis `main` | lui : son « go » (sa règle du 21 décembre 2026) |
