# La comptable corrige une ligne, et ce qui change après l'arrêt s'écrit au dossier suivant (23 décembre 2026)

Ce lot part de `ed3452dec`. La branche porte dessous deux lots déjà rendus : le ticket en double (`docs/lot-ticket-en-double-et-paye-par.md`) et « Pas encore payé » (`docs/lot-pas-encore-paye.md`).

## La demande

Ses messages du 23 décembre 2026, mot pour mot :

> si jamais il y a une erreur, est-ce que via le compte du comptable, elle peut, rentrer dans les documents PDF, Excel ou FEC? Elle peut cliquer sur les lignes pour modifier les intitulés ou les chiffres. Sans avoir besoin d'importer le dossier chez elle. Et par exemple, si elle décide de modifier un numéro, un chiffre ou un intitulé, qu'elle puisse également le sauvegarder pour que les prochaines fois, le dossier se remplisse avec ces intitulés.

> Chez vous la À / Corriger la À ( ça fonctionne comme ça pour chaque ligne pas seulement les ticket ?)

> 2 ok / Et 3 ok ne joue la la batterie

(3 : corriger les trois erreurs des dossiers arrêtés, puis coder l'écran de la comptable.)

> Je veux pas de doublon, pas de rustine, tout corriger à la racine

**Les trois erreurs**, écrites dans `TODO.md` le même jour : un ticket scanné deux fois et déjà arrêté ne se retirait plus ; un ticket rejeté puis corrigé (100 € en 10 €) restait à 100 € dans tous les FEC ; un paiement corrigé après l'arrêt n'arrivait nulle part.

## Le verdict

| | Verdict | Ce que la correction a supprimé | Fichier |
|---|---|---|---|
| 1. Elle corrige une ligne | **Codé**, par le lien et depuis son espace : montant et TVA sous la photo, fournisseur, catégorie, numéro et intitulé du compte. La ligne passe au vert | la feuille des catégories écrite dans `Releve.tsx` et celle du compte écrite dans `NumerosDeCompte.tsx` : une seule de chaque, partagée | `src/app/comptable/[jeton]/Corriger.tsx`, `src/lib/corriger-une-ligne.ts` |
| 2. « Pour chaque ligne » | **Codé** : ticket, achat payé par la banque, loyer, argent d'un client, argent perso. Le montant de la banque ne change jamais | | `ceQuiSeCorrige` |
| 3. « Que les prochaines fois, le dossier se remplisse » | **Codé** : « Toujours pour Garage du Pont » range les prochains tickets et lignes de banque ; un compte changé vaut pour toute la catégorie | trois actions de compte qui répétaient garde, refus et panne | `src/server/repositories/categories-retenues.ts` |
| 4. Les trois erreurs du dossier arrêté | **Corrigées à la racine** : chaque geste garde ce que le dossier avait écrit ; le suivant écrit la différence | quatre refus posés à côté de la règle (retirer un double, changer de date, de moyen, de catégorie) et ce qui les nourrissait : `ticketRange`, `CHANGERAIT_DE_DOSSIER`, `piecesDejaRangees`, `ticketsSeulsDuDossierRange` | `src/server/repositories/rectifications.ts` |
| 5. Les fichiers | **Codé** : tant que personne n'a téléchargé le dossier, ses trois fichiers se refont justes ; sinon ils ne bougent plus. « Déjà fait dans mon logiciel » : rien ne s'écrit deux fois chez elle | la seconde lecture du dossier (`leDossier`, `facturesDuDossier`, `reglementsDuDossierLus`, `lignesDesReglements`) | `sortirLeDossier`, `src/server/dossier-comptable.ts` |
| 6. « Chez vous » A | **Codé** : la carte verte en tête de Mes dossiers, la pièce, « Remettre comme avant » ; « Par fournisseur » dans Numéros de compte | la feuille photo écrite dans `Releve.tsx` | `src/lib/cartes-du-comptable.ts` |
| 7. Ma TVA | **Trouvé en route, corrigé** : corriger un ticket d'un mois arrêté changeait une TVA déjà déclarée. La différence va au mois de la correction, comme au FEC | `totalTvaDeductible`, `totalAutoliquide`, `tvaDue` : quatre écrans additionnaient chacun de leur côté | `src/lib/tva-des-achats.ts` |
| 8. La carte « Ma TVA » de Terminés | **Trouvé en route, corrigé** : elle déduisait la TVA d'une facture autoliquidée sans la compter due | sa seconde addition | `src/server/tva-courante.ts` |
| 9. L'attestation | **Trouvé en route, corrigé** : une ligne retirée après la signature la laissait « à jour » | | `derniereAttestation` |
| 10. « Rien ne se modifie » | **Trouvé en route, corrigé** : l'écran « Votre comptable » et le mode d'emploi le promettaient encore | la phrase | `VotreComptable.tsx`, `src/lib/fiches-mode-emploi/comptable.ts` |
| 11. Une copie de fichier orpheline | **Trouvé en route, corrigé** : des totaux de facture refusés laissaient la copie du fichier sans propriétaire | | `taperLesTotauxAction` |

### Fait autrement, et pourquoi

- **Elle ne modifie ni le PDF, ni l'Excel, ni le FEC** : elle modifie la ligne, et les trois se refont ensemble. Touchés un par un, ils finiraient par se contredire.
- **Un montant ne se retient jamais** : il vient de sa pièce.
- **« Remettre comme avant » oublie aussi le « Toujours »** posé avec la correction, sinon le ticket suivant reprendrait ce qu'il vient de refuser.
- **Un ticket ajouté après l'arrêt de son mois compte au mois où il est ajouté**, dans Ma TVA comme au FEC, qui le faisait déjà. L'écran le dit au moment du scan.

## Les inventaires

| Liste | Commande | Nombre |
|---|---|---|
| fichiers de `src/` changés par ce lot | `git diff --name-only ed3452dec -- src` | 73 |
| ce qui écrit un achat, une ligne de banque ou un dossier | `grep -rnE '\.(update\|insert\|delete)\((achatsTva\|mouvementsBancaires\|dossiersComptables)\)' src --include=*.ts` | 15, lus un par un : aucun ne change une entrée arrêtée hors de `enRectifiant` |
| les gestes qui passent par la trace | `grep -rnE '(lePatronRectifie\|enRectifiant\|surUnAchat\|surLaLigne)\(' src --include=*.ts` | 13 |
| ce qui fait sortir un dossier | `grep -rn 'sortirLeDossier(\|sortirLesDossiers(' src --include=*.ts` | 9 : ses deux portes, ses deux téléchargements à elle, l'attestation, l'arrêt du suivant, Mes données |
| les additions de Ma TVA | `grep -rnE 'tvaDeLaPeriode(Courante)?\(' src --include=*.ts --include=*.tsx` | 5 |
| les feuilles partagées et leurs montages | `grep -rnE '<(CorrigeParMonComptable\|ParFournisseur\|FeuilleDuCompte\|FeuilleDesCategories\|PieceEnFeuille\|Corriger\|FeuilleDeCorrection)\b' src --include=*.tsx` | 11 |
| les actions ouvertes à la comptable | `grep -rnE 'direDepuisSonEcran\(\|corrigerDepuisSonEcran\(' src/app --include=*.ts` | 6, dont quatre actions et les deux gestes communs |
| la promesse devenue fausse | `git grep -n 'Rien ne se modifie\|sans rien modifier' ed3452dec -- src` | 3 : l'écran, sa fiche et la preuve de la fiche ; 0 aujourd'hui |
| les fichiers d'écran touchés | `git diff --name-only ed3452dec -- src/app` | 30 |
| les écrans que le lot atteint | `npm run niveau` | 87 adresses, niveau 3 (« une migration ») |
| les suites navigateur qui ouvrent un écran touché | `grep -rln 'termines/tva\|termines/comptable\|comptable/clients\|reglages/comptes\|/comptable/' scripts --include=*e2e.ts` | 33 |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué |
|---|---|---|---|
| la trace d'une entrée arrêtée (`enRectifiant`) | `grep -rnE '\.(update\|insert\|delete)\((achatsTva\|mouvementsBancaires)\)' src` : les ventes ont déjà la leur (`src/lib/ecritures-correctives.ts`, §752) | `grep -rnE '(lePatronRectifie\|surUnAchat)\(' src` : « En double ? », « Payé par », la catégorie, le repas, la correction, le retrait, relier et détacher | `test-rectifications-db` (19), `test-facture-a-payer-db` (17), `test-dossier-sans-banque-db` (35), `test-sans-banque-la-suite-db` (49), `test-banque-db`, `test-pour-mon-comptable-db` (26) |
| le dossier suivant écrit la différence | `grep -rnE 'ecrituresDuDossier\(' src` : 3, une seule composition | l'arrêt, l'aperçu, la version refaite | `test-dossiers-comptables-db` (40), `test-dossier-simule-db` (19), `test-dossier-deux-mois-db` (16), `test-ecritures-correctives` (27), `test-dossier-comptable-pdf` (31), `test-fec-au-hasard` |
| un dossier « sorti » | `grep -rn 'fichiersDuDossierArrete(' src` : 5 | les téléchargements des deux côtés, le .zip, Mes données, l'attestation | `test-acces-comptables-db` (34), `test-export-entreprise`, `test-attestation-comptable-db` (9), `test-retention-effacement` (24), `test-acces-comptable-e2e` (16) |
| la correction par la comptable | `grep -rnE 'poserVerdictParJeton\(\|poserVerdictAuCabinet\(' src` : la même porte que son verdict | le lien et son espace | `test-corriger-chez-la-comptable-db` (12), `test-corriger-chez-la-comptable-e2e` (9), `test-actions-gardees-db`, `test-ecritures-declarees`, `test-verification-comptable-e2e` (15), `test-retour-comptable-e2e` (8) |
| les numéros et intitulés de compte | `grep -rn 'libelleDuCompte(' src` : une seule règle | `grep -rn '<FeuilleDuCompte' src` : Réglages et son écran | `test-numeros-du-comptable-e2e` (4), `test-corriger-chez-la-comptable-e2e` |
| Ma TVA | `grep -rn 'listerAchatsTva(' src` : 2, il reste à la recherche de tickets de l'assistant | `grep -rnE 'tvaDeLaPeriode(Courante)?\(' src` : Ma TVA, ses deux calculettes, la carte de Terminés | `test-apres-l-arret` (8), `test-achats-tva-repo` (16), `test-achats-autoliquides-db` (6), `test-tva-calculette-e2e` (5), `test-tva-en-tete-e2e` (11), `test-tva-multiple-e2e` (9), `test-periodicite-tva-e2e` (9) |
| l'attestation périmée par une correction | `grep -rn 'attestationAJour(' src` : 2, la règle et sa lecture | Mes dossiers, le lien, l'accueil | `test-attestation-comptable-db` (9, vue rouge sans la correction), `test-attestation-comptable-e2e` (7) |
| les migrations 0258 et 0259 | `grep -rln 'rectifications\|dossiers_refaits\|categories_retenues' drizzle/*.sql` : elles seules | `npx tsc --noEmit` tient chaque lecture du schéma | `test-migrations-sous-rls`, `test-retention-effacement`, `test-fermeture-compte-db` (30) ; elles ajoutent, ne réécrivent rien |
| l'effacement d'un dossier d'essai | `grep -rln 'DELETE FROM dossiers_comptables' scripts` : 3, l'outil commun, et deux suites dont le dossier ne porte aucune correction | `grep -rln '_effacer-les-dossiers' scripts` : 8 | les huit suites, au navigateur |

## Les contrôles

EN_ATTENTE

## La revue indépendante

EN_ATTENTE

## La mesure

- trouvé par la revue : 0
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert

| | Qui |
|---|---|
| la batterie, commune aux trois lots de la branche, puis `main` | lui, son go |
| une correction faite avant cette version, dans un dossier déjà arrêté, ne se rattrape pas toute seule : rien n'avait gardé l'ancien montant. Ne pas arrêter son dossier d'ici là | lui |
| dans Ma TVA, un règlement de client retiré ou noté après l'arrêt change encore le mois déjà déclaré, barré et expliqué (sa planche du 26 septembre 2026), quand le FEC l'écrit au dossier suivant | lui, sur planche |
| dans le dossier en cours, sa comptable lit et ne corrige pas | lui, s'il le veut |
