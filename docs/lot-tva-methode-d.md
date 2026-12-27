# TVA : d'abord le taux le plus haut, en réglage (27 décembre 2026)

La méthode D de la planche `appli/soignee/tva-acomptes-a-part.html`, codée,
avec son réglage dans « Mon entreprise ». Le document de la planche :
`docs/lot-planche-tva-acomptes-a-part.md`.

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
| fichiers du lot | `git diff --name-only origin/main` (après la fusion de `main` et les corrections de la revue, avant le CHANGELOG et la page de ce document) | 47 |
| fichiers de code du lot | la même, sous `src`, `scripts`, `drizzle` ; s'y ajoutent `appli/scripts/annulations-sur-le-pdf/exemple.ts` (un exemple qui compose un dossier), la question 15 et la mémoire du dépôt | 39 |
| écrans atteints | `npm run niveau` | 88 |
| fichiers qui nomment `entreesDuReleve` | `grep -rlw entreesDuReleve src scripts appli --include=*.ts --include=*.tsx --include=*.mts` | 10 |
| … `partsDesReglements` (le partage d'un règlement) | la même commande | 5 |
| … `partsDeLAcompte` (le partage d'un acompte reçu) | la même commande | 6 |
| … `regrouperParPiece` et `piecesDuReleve` (les pièces de la page) | la même commande, pour chacun | 5 et 6 |
| … `tauxDesFactures` (la seule lecture de la méthode et des taux d'une facture) | la même commande : `paiements-facture.ts` (le relevé, l'annulation d'un règlement) et `ventes-du-dossier.ts` (le FEC, le dossier) | 2 |
| … `methodeDesTauxDans` et `methodeDesTauxDe` (le réglage lu) | la même commande | 2 et 3 |
| … `lignesDeLaFactureDAcompte` | la même commande : `factures-d-acompte.ts`, `facture-d-acompte.ts`, `test-methode-des-taux.ts`, et un commentaire de `exigibilite-tva.ts` | 4 |
| … `ChoixEnPhrases` et `useChoixEnregistre` (la liste et le geste des deux réglages de la TVA) | la même commande | 3 et 3 |
| … `porteUnMontant` (le test « non nul », écrit une fois) | la même commande | 3 |
| … `enListe` (« a, b et c ») | la même commande ; `jour.ts` y figure pour sa copie locale du même nom, inventoriée | 4 |
| … `methodeDeLAcompte` | la même commande | 3 |
| écrans qui composent ou rendent le dossier du comptable (`lEntrepriseDuDossier`) | `grep -rlw "composerLeDossier\|emporterLeDossier" src --include=*.ts --include=*.tsx` | 8 |
| suites en base qui composent un dossier | `ls scripts/*-db.ts \| xargs grep -l "composerLeDossier\|arreterLeDossier\|dossier-comptable\""`, toutes dans les 62 | 12 |
| … `avoirsDesFactures` et `apresAvoirs` (l'avoir porte désormais ses taux) | la même commande, pour chacun | 6 et 6 |
| lecteurs de la TVA figée d'un acompte | `grep -rln "tvaDeLAcompte\|tva_de_l_acompte" src --include=*.ts --include=*.tsx` | 7 |
| tables sous FORCE RLS que 0268 touche | `grep -rn "FORCE ROW LEVEL SECURITY" drizzle/ \| grep -E "entreprises\|factures"` : `factures` l'est ; 0268 n'y écrit aucune ligne (`ADD COLUMN … DEFAULT`) | 1 |
| suites en base qui passent par une porte touchée | `ls scripts/*-db.ts \| xargs grep -lE 'tvaDeLaPeriode\|noterPaiement\|noterAcompteDuChantier\|emettreFacture\|cocherAcompte\|genererFec\|dossierDuComptable\|ventesDuDossier\|creerAvoir\|retirerPaiement\|facturesEnAttente\|piecesDuReleve\|factureDAcompte'`, plus les 6 suites du lot qui ne finissent pas en `-db` ou que l'expression manque (`test-apres-l-arret`, `test-dossier-simule-db`, `test-facture-pdf`, `test-libelle-sans-limite-pdf`, `test-papier-devis-facture`, `test-migration-0268-base-habitee`) | 62 |
| suites navigateur des écrans touchés | `ls scripts/*-e2e.ts \| xargs grep -lE 'reglages/identite'` (8), `… 'tva/collectee\|ligne-calculette\|reglement-calculette'` (5), `… '"/termines/tva["?]\|/termines/tva\`\|termines/tva\$'` (22), puis, après la revue, `… 'factures/acompte\|facture-d-acompte\|termines/comptable\|/comptable/'` et `ls scripts/*-e2e.ts \| grep acompte` (les écrans qui notent un acompte, font sa facture ou montrent le dossier), sans doublon | 44 |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| le partage d'un règlement : `partsDesReglements` suit la méthode de la facture ; sous `taux_haut`, `partsDAbordLePlusHaut` (`src/lib/methode-des-taux.ts`) | le même partage pour l'acompte reçu avant sa facture : `partsDeLAcompte` le suit aussi (`grep -n "partsDAbordLePlusHaut" src/lib/exigibilite-tva.ts` : 2 appels) ; l'émission aux débits (`ceQueLEmissionDeclare`) prend les restes exacts | `grep -rlw partsDesReglements src scripts` : le relevé (`entreesDuReleve`), `enAttenteDeReglement`, l'annulation d'un règlement (`tvaDueDuReglement`), le FEC et le dossier (`dossier-du-comptable.ts`) | `npx tsx scripts/test-methode-des-taux.ts` (23 cas, dont 300 tirages), `test-exigibilite-tva.ts`, `test-fec-au-hasard.ts` (1 500 dossiers, D tirée au hasard, 0 écart), `test-fec-acomptes.ts`, `test-dossier-trois-fichiers.ts`, `test-ecritures-correctives.ts` ; en base `test-methode-des-taux-db.ts` (13 cas), `test-paiements-facture-db.ts`, `test-dossier-simule-db.ts` |
| la méthode d'une facture : figée à son émission (`factures.methode_des_taux`), sauf quand un de ses acomptes a déjà payé d'abord le taux le plus haut (`methodeDeLaFacture`) | la méthode lue une seule fois : `grep -n "methodeDesTaux\b" src/server/repositories/*.ts` rend le réglage lu et écrit, l'émission (`factures.ts:2812`) et la lecture de `tauxDesFactures`, rien d'autre | `tauxDesFactures` : le relevé, l'annulation, le FEC et le dossier (`grep -rlw tauxDesFactures src`) ; l'émission : `emettreFacture`, `ls scripts/*-db.ts \| xargs grep -l emettreFacture \| wc -l` : 51 suites, toutes dans les 62 | `test-methode-des-taux-db.ts`, cas « la facture émise après le retour finit dans l'ordre de son acompte », vu rouge sans `methodeDeLaFacture`, et « retiré après l'émission, la facture repart à proportion et tombe juste une fois soldée » ; les 62 suites en base |
| le relevé : chaque ligne porte sa répartition (`repartition: { parts } \| { poids }`) et sa phrase (`pourquoi`) ; `piecesDuReleve` devient pur | aucune autre lecture ne répartit une ligne : `grep -rnw categoriesDe src` : 0 (l'ancienne relecture des taux dans `piecesDuReleve`) ; la liste « Vos factures » de Ma TVA prend les mêmes pièces (`src/app/termines/tva/page.tsx`, une ligne) | `grep -rlw piecesDuReleve src scripts` : les deux pages, `test-tva-par-taux-db.ts`, `test-tva-d-un-acompte-db.ts`, `test-methode-des-taux-db.ts` | `test-tva-par-taux.ts` (19 cas), `test-surligner-le-papier.ts`, en base `test-tva-par-taux-db.ts` et `test-tva-d-un-acompte-db.ts` sous `atlas_app` ; les 28 suites navigateur |
| l'avoir porte ses taux (`parTaux`, `categoriesDeLAvoir`) : un règlement se partage sur ce qui reste | `ventes-du-dossier.ts` relisait les lignes de l'avoir pour le dossier : supprimé, il lit `avoirsDesFactures` (`grep -rn "lignesAvoir" src/server/repositories/ventes-du-dossier.ts` : 0) | `grep -rlw avoirsDesFactures src scripts` : 6 fichiers | `test-avoirs-db.ts` (9), `test-rectifications-db.ts` (20), `test-dossiers-comptables-db.ts` (40), `test-attestation-fiscale.ts` |
| la facture d'acompte nomme sa part (« Acompte sur la part à 20 % du devis n° … ») | le libellé d'un acompte s'écrit à un seul endroit : `grep -rn '`Acompte sur' src --include=*.ts --include=*.tsx` : 3 lignes, toutes dans `src/lib/facture-d-acompte.ts` | `grep -rlw lignesDeLaFactureDAcompte src scripts` : `factures-d-acompte.ts`, `facture-d-acompte.ts`, deux suites | `test-methode-des-taux-db.ts` (le PDF lu : libellé, 427,50 / 85,50 / 513,00), `test-facture-d-acompte-db.ts`, `test-acompte-coche-db.ts` |
| la migration 0268 : deux colonnes `NOT NULL DEFAULT 'proportion'` et leurs `CHECK` | aucun `UPDATE` : rien n'est réécrit, ni sous FORCE RLS ni ailleurs (`grep -v "^--" drizzle/0268_methode_des_taux.sql | grep -ci update` : 0 ; les deux mentions sont des commentaires) | `grep -rn "methodeDesTaux" src/server/db/schema.ts` : `entreprises` et `factures` | `npx tsx scripts/test-migration-0268-base-habitee.ts` (5 sur 5, base habitée sous FORCE RLS avec le déclencheur de 0209 ; vu rouge sur une migration dégradée) ; appliquée à la base montée |
| le réglage dans Mon entreprise (`MethodeDesTaux.tsx`, `reglerMethodeDesTauxAction`) | les autres réglages de la TVA du même écran (`grep -n "Exigibilite\|Periodicite" src/app/reglages/identite/page.tsx`) gardent leur place ; le nouveau vient après eux | l'écran `/reglages/identite` ; `grep -rlw reglerMethodeDesTauxAction src` : son composant | `test-methode-des-taux-e2e.ts` (5 sur 5, vu rouge sur l'état dégradé) ; les 8 suites navigateur de l'écran ; regardé (`npm run voir -- /reglages/identite --large`) |
| la page TVA collectée : les acomptes à part, chaque règlement sous sa facture, sa phrase au toucher, les montants en gras (`TableauCalculette`, `collectee/page.tsx`) | `grep -rlw TableauCalculette src/app` : la déductible le monte aussi, ses pièces sans règlements ni détail ; ses montants passent en gras, comme le plan de la planche le voulait (« pour les deux pages qui le montent ») | la collectée, la déductible, `piece-de-la-correction.ts` | `test-methode-des-taux-e2e.ts`, `test-tva-collectee-par-facture-e2e.ts`, `test-tva-calculette-e2e.ts`, `test-corriger-chez-la-comptable-e2e.ts` ; regardée (`npm run voir -- /termines/tva/collectee --large`, et le règlement à deux taux touché) |
| `exigibiliteDe` et `methodeDesTauxDans` : plus de défaut deviné quand l'entreprise ne se lit pas | le même défaut deviné ailleurs dans le fichier : `grep -n '?? "' src/server/repositories/paiements-facture.ts` : 4 lignes, toutes `saisie.montant ?? ""` avant `montantRecuAEcrire`, qui refuse le vide : pas un défaut deviné | `grep -rlw exigibiliteDe src scripts` : 4 fichiers | `test-paiements-facture-db.ts`, `test-tva-par-taux-db.ts` ; une entreprise introuvable : pas vérifié (il faudrait un contexte qui ne lit pas sa propre entreprise) |
| la phrase du règlement qui solde (`pourquoiCesTaux` reçoit `solde`, que `partsDesReglements` rend) | la même phrase pour un acompte : il ne solde jamais son devis (`pourquoiDeLAcompte`, `solde: false`) | `grep -rlw pourquoiCesTaux src scripts` : 5 fichiers | `npx tsx scripts/test-methode-des-taux.ts`, cas « le règlement qui solde finit toutes les parts », par `entreesDuReleve`, vu rouge sans la correction |
| corrigé, un acompte garde sa méthode (`tvaAuJourRecu` reçoit l'acompte corrigé, `methodeDeLAcompte`) | les quatre appels de `tvaAuJourRecu` (`grep -n "tvaAuJourRecu(" src/server/repositories/paiements-facture.ts`) : deux corrections, qui passent l'acompte ; deux acomptes neufs, `null` | la correction d'un règlement posé sur un brouillon (`majReglementRecu`) et celle d'un acompte noté (`corrigerAcompteDuChantier`) | `test-methode-des-taux-db.ts`, deux cas, vus rouges sans la correction ; `test-acomptes-notes-db.ts`, `test-acompte-par-la-banque-db.ts`, `test-acompte-coche-db.ts` |
| une seule liste et un seul geste pour les deux réglages de la TVA (`ChoixEnPhrases`, `useChoixEnregistre`) | le même geste « choisir puis revenir » dans `PeriodiciteTva.tsx` : il revient à la valeur d'avant et affiche ce que la base rend, sur `ChoixEnMots` ; pas le même défaut, laissé (`grep -rn "setChoisie(actuelle)" src` : 0) | `ExigibiliteTva.tsx`, `MethodeDesTaux.tsx` (`grep -rlw ChoixEnPhrases src`) ; l'écran Mon entreprise | les 8 suites navigateur de `/reglages/identite` ; regardé (`node voir/reglage.mjs`, les deux réglages) |
| le dossier du comptable exige son entreprise (`lEntrepriseDuDossier`) | `git grep -n 'tvaExigibilite ??' -- src` : 0 ; reste le motif `e?.moisFinExercice ?? MOIS_FIN_PAR_DEFAUT` sur deux écrans, sur une colonne `NOT NULL` (`git grep -n "moisFinExercice ??" -- src`) : hors du lot, dans « Ce qui reste ouvert » | `grep -rlw "composerLeDossier\|emporterLeDossier" src` : 8 fichiers | les 12 suites en base qui composent un dossier, dans les 62 ; `test-dossiers-comptables-e2e`, `test-pour-mon-comptable-e2e`, `test-verification-comptable-e2e` |
| le test « non nul » (`porteUnMontant`) et « a, b et c » (`enListe`) écrits une fois | `git grep -n "isZero() \|\| !" -- src/lib` : 0 ; `git grep -n 'slice(0, -1).join(", ")' -- src` : 11 copies d'avant le lot, inventoriées dans `docs/doublons-et-rustines.md` | `exigibilite-tva.ts`, `tva-par-taux.ts`, `methode-des-taux.ts`, `attestation-fiscale.ts` | `test-attestation-fiscale.ts`, `test-tva-par-taux.ts`, `test-exigibilite-tva.ts`, `test-methode-des-taux.ts` |
| l'intertitre sur la première pièce de son bloc (`collectee/page.tsx`) | la déductible n'a pas d'intertitre (`grep -n intertitre src/app/termines/tva/deductible/page.tsx` : 0) | la seule page collectée | `test-methode-des-taux-e2e.ts` (intertitres « Factures » puis « Acomptes reçus ») ; une autoliquidation avec un acompte : pas vérifié à l'écran (la démonstration n'en a pas) |

## La revue indépendante

(à venir)

## La mesure

- trouvé par la revue : (à venir)
- trouvé par le patron après livraison : 0
