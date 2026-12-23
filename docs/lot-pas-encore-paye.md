# « Pas encore payé » (23 décembre 2026)

## La demande

Ses messages du 23 décembre 2026, mot pour mot :

> Ok, ça me va de faire ça. Par contre, ça veut dire que si... si le paiement s'écrit dans le dossier en janvier, il faut remettre le justificatif et la facture à côté pour qu'on sache ce que c'est, quoi.

> Non, ne lance pas la batterie. Fais-moi déjà cette correction-là. Rajoute-moi juste un bouton pas encore payé. Et pas besoin de me faire de planche, tu le codes. À la limite, tu me fais juste une photo que je vois à quoi ça ressemble. Et tu codes sans lancer de batterie.

Ce qu'il avait accepté juste avant : une facture déposée avec « Pas encore
payé » entre au dossier comme une somme due et ne retient plus l'arrêt ; le jour
où il paie, il la touche et dit comment ; l'achat reste dans l'ancien dossier,
le paiement s'écrit dans le suivant ; il ne rouvre jamais un ancien dossier.

## Le verdict

| | Verdict | Ce que la correction a supprimé | Fichier |
|---|---|---|---|
| 1. Le bouton | **Codé.** « Pas encore payé », sous les quatre moyens de « Payé par » : sur la feuille d'un achat, sous un ticket déjà saisi dans Ma TVA, et sur sa carte « À justifier » | le blocage d'une facture due, qui n'avait aucune réponse juste | `src/app/termines/tva/PayePar.tsx`, `FeuilleAchat.tsx`, `PayeParDuTicket.tsx` |
| 2. Une somme due | **Codé.** La facture entre au dossier : sa charge, sa TVA, le fournisseur à payer, rien de sorti. Le dossier s'arrête sans l'attendre | rien : un cas que la règle ne savait pas dire | `src/lib/achats-par-la-piece.ts`, `src/lib/fec-import.ts` |
| 3. Le jour où il paie | **Codé.** « Pour mon comptable » montre « À payer » et sa liste. « Je l'ai payé », comment, quel jour, « Enregistrer ». Le même bouton est sous l'achat dans Ma TVA | rien : un geste neuf | `src/app/termines/tva/PayerLaFacture.tsx`, `src/app/termines/comptable/DossierEnCours.tsx` |
| 4. Le dossier suivant | **Codé.** Le dossier arrêté ne bouge pas. Le paiement s'écrit dans celui du jour où il le dit : « Payé par virement, achat du 10/11/2026 » | la règle « un achat ne se paie que dans son dossier ou par sa banque » | `src/lib/achats-par-la-piece.ts` (`entreeSeuleDuTicket`) |
| 5. « Remettre la facture à côté » | **Codé.** Dans le dossier de janvier, la ligne du paiement porte la facture : son cadre et sa photo dans le PDF, un onglet « Factures payées » dans l'Excel, son fichier dans le .zip, et son lien chez sa comptable | rien : la pièce suit la ligne | `src/server/dossier-comptable.ts`, `src/server/pdf/dossier-comptable-pdf.ts`, `src/lib/excel-du-dossier.ts`, `src/lib/zip-du-dossier.ts` |
| 6. « Juste une photo » | **Envoyée**, sans planche | | la conversation |

### Fait autrement, et pourquoi

- **Une facture autoliquidée n'a pas le bouton.** Sa date est celle du paiement :
  c'est elle qui rend la taxe due. Elle se note le jour où il la paie.
- **Payée avant l'arrêt de son dossier, elle n'y fait qu'une entrée**, au jour du
  paiement : deux lignes pour le même achat n'apprendraient rien à sa comptable.
- **Un paiement dit en retard garde son vrai jour.** Payée le 28 novembre et
  dite après l'arrêt de novembre, elle va au dossier de décembre, datée du
  28 novembre, comme une ligne de banque arrivée en retard.
- **La ligne de banque qui arrive un mois après se propose, elle ne se relie pas
  seule.** Deux factures du même montant chez le même fournisseur existent : au
  delà de cinq jours, il choisit.

## Les inventaires

| Liste | Commande | Nombre |
|---|---|---|
| ce qui écrit un achat en base | `grep -rn "insert(achatsTva)" src --include=*.ts` | 1 (`insererAchat`) |
| ce qui modifie un achat en base | `grep -rnE "\.update\(achatsTva\)" src --include=*.ts` | 10, tous dans `achats-tva.ts` ; quatre touchent le paiement : `poserMoyenDuPaiement`, `noterLaFacturePayee`, `corrigerAchat`, `trancherLeDouble` |
| les trois composants du paiement, et leurs montages | `grep -rnE "<(PayePar\|PayeParDuTicket\|PayerLaFacture)( \|$)" src/app --include=*.tsx` | 8 : la feuille, sous un ticket de Ma TVA (deux), la carte « À justifier », la carte d'un rejet, « À payer », et deux qui se montent l'un l'autre |
| ce qui range un achat seul dans un dossier | `grep -rnE "(entreeSeuleDuTicket\|ecritureDuTicket\|ecritureDeLaLigne)\(" src --include=*.ts --exclude=achats-par-la-piece.ts` | 2, dans `pour-mon-comptable.ts` : une lecture pour l'arrêt, l'écran, le PDF, l'Excel, le FEC, le .zip et sa comptable |
| où une ligne « paie un achat d'ailleurs » | `grep -rn "achatDAilleurs" src --include=*.ts --include=*.tsx` | 14 |
| l'ancien nom de cette règle | `grep -rn "paieUnAchatDAilleurs" src scripts` | 0 |
| ce qui additionne un relevé | `grep -rn "totauxDuReleve(" src --include=*.ts --include=*.tsx` | 6 : la règle, l'écran du dossier (deux), le relevé du mois, l'assistant (deux) |
| ce qui sait qu'une entrée est due ou payée à part | `grep -rn "paiementAPart" src --include=*.ts --include=*.tsx` | 14 |
| les fichiers d'écran touchés par ce lot | `git diff --name-only 785df2d96 -- src/app; git ls-files -o src/app` | 13 |
| les écrans que le lot atteint | `npm run niveau` | 87 adresses, niveau 3 (« l'argent : facturation, TVA, devis ou règlements »), le lot du ticket en double compris |
| les suites navigateur qui ouvrent un écran touché | `grep -rln "termines/tva\|termines/comptable\|/fournisseurs" scripts --include=*e2e.ts` | 31, plus `annulations-chez-la-comptable` : toutes jouées |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué |
|---|---|---|---|
| « Pas encore payé » accepté là où un moyen était exigé | `grep -rn "PAS_ENCORE_PAYE" src` : 19 lignes, lues une par une ; les règlements de clients n'en ont pas | `grep -rn "lireLeMoyenDeLAchat(" src` : l'ajout, la correction, « Payé par » dit après coup | `test-facture-a-payer-db` (17 essais), `test-achat-tva`, `test-achats-tva-repo`, `test-achats-autoliquides-db` ; au navigateur `facture-a-payer`, `autoliquidation`, `scan-automatique`, `montants-tapes`, `prix-negatif-partout` |
| `entreeSeuleDuTicket` : un paiement hors de son achat | `grep -rn "entreeSeuleDuTicket(" src` : une seule décision, dans `achats-par-la-piece.ts` | `grep -rnE "(releveDesJours\|lireLeDossier\|releveDuDossier)\(" src` : 10, l'écran, l'arrêt, les trois fichiers, sa comptable, l'assistant | `test-achats-par-la-piece` (28), `test-dossier-sans-banque-db` (35), `test-sans-banque-la-suite-db` (49), `test-dossiers-comptables-db` (40), `test-dossier-simule-db`, `test-dossier-deux-mois-db`, `test-fec-au-hasard`, `test-dossier-trois-fichiers` |
| `achatDAilleurs` remplace `paieUnAchatDAilleurs` | `grep -rn "paieUnAchatDAilleurs" src scripts` : 0 | `grep -rn "achatDAilleurs" src` : le PDF, l'Excel, le .zip, l'espace de sa comptable | `test-acces-comptable`, `test-acces-comptables-db`, `test-verification-comptable-db`, `test-zip-du-dossier`, `test-dossier-comptable-pdf` ; au navigateur `acces-comptable`, `verification-comptable`, `retour-comptable` |
| `totauxDuReleve` compte une somme due pour zéro | `grep -rn "totauxDuReleve(" src` : 6, la même fonction partout | le dossier, le relevé du mois, l'assistant (`src/server/ai/tools/lire-releve.ts`) | `test-pour-mon-comptable`, `test-assistant-releve-db`, et un relevé mesuré sur trois périodes : 0,00 € en novembre, 480,00 € en décembre, 480,00 € sur l'année |
| le Check up cherche la ligne d'une facture due au-delà de cinq jours | `grep -rn "JOURS_AVANT_LA_BANQUE" src/lib/pour-mon-comptable.ts` : une seule règle | `grep -rn "checkUp(" src` : « Vérifier », et la proposition sous une ligne | `test-pour-mon-comptable` (68), `test-facture-a-payer-db`, `test-pour-mon-comptable-e2e` |
| `corrigerAchat` garde ou efface le jour du paiement | `grep -rnE "\.update\(achatsTva\)" src` : 10, lus un par un | `grep -rn "corrigerAchat(" src` : la feuille rouverte après un rejet | `test-facture-a-payer-db`, `test-retour-comptable-db`, `test-sans-banque-la-suite-e2e` |
| un double tranché : l'achat gardé prend le paiement de l'autre | `grep -rn "paiementQuiPasse(" src` : 2, la règle et `trancherLeDouble` | `grep -rn "<EnDouble" src/app` : Ma TVA et la carte « À justifier » | `test-achats-par-la-piece`, `test-facture-a-payer-db` (l'une à payer, l'autre par carte), `test-sans-banque-la-suite-e2e` |
| le FEC : payer le fournisseur, et une facture d'avant le premier dossier | `grep -rn "payerLeFournisseur(" src/lib/fec-import.ts` : 2, l'achat et son paiement à part | `grep -rn "ecrituresDuDossier(" src` : l'arrêt et l'aperçu | `test-fec-au-hasard`, `test-achats-par-la-piece`, `test-dossier-trois-fichiers`, `test-dossier-comptable-pdf` |
| la caisse d'avant le dossier compte une facture payée en espèces après coup | `grep -rn "caisseAvant(" src/server/dossier-comptable.ts` : 2 | l'arrêt et l'aperçu, par `composerLeDossier` | `test-dossier-sans-banque-db`, `test-facture-a-payer-db` |
| `CarteARegarder` : une seule pièce du même montant se propose | `grep -n "a.tickets.length" src/app/termines/comptable/CarteARegarder.tsx` : la même question à une ou plusieurs | `grep -rn "<CarteARegarder" src/app` : 3, le dossier, le relevé du mois, « Mes dossiers » | `test-facture-a-payer-e2e` (elle se propose, « Ce n'est pas lui », elle se relie), `test-photo-du-check-up-e2e`, `test-pour-mon-comptable-e2e`, `test-retour-comptable-e2e` |
| « 1 facture payée » dans le compte des pièces | `grep -rn "piecesDuDossier(" src` : 2, une seule phrase | la tête du dossier, la case de Terminés (`etatDeLaCaseDuDossier`) | `test-pour-mon-comptable`, `test-pour-mon-comptable-db` |
| l'onglet « Factures payées » de l'Excel | `grep -rn "feuillesDuDossier(" src` : 2, une seule composition | le fichier et son aperçu (`ApercuDuDossier.tsx`) | `test-dossier-trois-fichiers`, `test-facture-a-payer-db`, `test-facture-a-payer-e2e` (l'onglet ouvert) |
| le relevé d'un mois sait qu'un achat est déjà rangé (`payeHorsDeSonDossier`) | `grep -rn "releveDesJours(" src` : 4, la règle, le mois, l'année, l'assistant | `grep -n "comptaDe(" "src/app/termines/comptable/[periode]/page.tsx"` : la seule catégorie à choisir | `test-achats-par-la-piece` (28), `test-facture-a-payer-db` (17), `test-facture-a-payer-e2e`, `test-assistant-releve-db`, `test-sans-banque-la-suite-e2e` |
| la migration 0257 | `grep -rn "a_payer" drizzle` : elle seule | `npx tsc --noEmit` tient chaque lecture du schéma | `test-migration-0257-base-habitee` (des achats déjà en base restent tels quels) |

## La revue indépendante

Un second agent, sans la conversation ni les conclusions de la session. Neuf
trouvailles, chacune relue dans le code, et une branche soupçonnée.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| 1. le même défaut ailleurs (`git grep -n "paiementAPart"`) | Le relevé du mois proposait de ranger le paiement d'un achat qu'un dossier arrêté a déjà rangé, puis refusait. Vrai aussi d'une ligne de banque, avant ce lot | **Corrigé pour les deux** : `payeHorsDeSonDossier` (`src/lib/achats-par-la-piece.ts`), lu par `releveDesJours`. L'essai a été vu rouge sans la correction |
| 2. les appelants non joués (`grep -rnE "choix-ticket" scripts`) | « Un ticket du même montant : », « Ce n'est pas lui » : aucune suite, aucune fiche | **Corrigé** : un essai au navigateur, et la fiche `comptable-justifier-ticket` |
| 3. les écrans regardés (`npm run niveau`) | Le document ne disait pas lesquels | **Corrigé** : chaque adresse ouverte au navigateur sur la version bâtie (`next start`), regardée, listée dans « Les contrôles » |
| 4. la mémoire du dépôt (`git grep -n "quatre onglets"`) | Le cinquième onglet de l'Excel n'était écrit nulle part, et l'aperçu ne l'éprouvait pas | **Corrigé** : `ARCHITECTURE.md` §765 et §611 à sa suite, trois commentaires, un essai au navigateur |
| 5. ce que chaque modification casse (`docs/lot-pas-encore-paye.md`) | Six modifications sans leur ligne | **Corrigé** : leurs appelants relus (`grep -rn "<CarteARegarder" src/app` et les autres du tableau), et le relevé du mois ajouté |
| 6. les pages (`docs/lot-ticket-en-double-et-paye-par.html`) | Page en retard sur son document | **Corrigé** : régénérée (`node scripts/md-en-page.mjs`), relue : « tranché le 23 décembre 2026, codé » |
| 7. la page de ce document (`ls docs/lot-pas-encore-paye*`) | Elle manquait | **Corrigé** : `node scripts/md-en-page.mjs docs/lot-pas-encore-paye.md` |
| 8. le mode d'emploi (`grep -rn "comment vous l'avez payé" src/lib/fiches-mode-emploi`) | Trois fiches ne citaient pas « Pas encore payé », et la neuve taisait « Je l'ai payée » et la facture déposée | **Corrigé**, `test-mode-emploi` (39) |
| 9. les doublons (`grep -n "peutAttendre" src/server/repositories/*.ts`) | Une règle recalculée dans `trancherLeDouble` | **Corrigé** : il lit `garde.peutAttendre` |
| ce qu'elle n'a pas pu vérifier | une branche peut-être morte dans `fec-import.ts` ; le rendu des écrans ; les suites | **La branche l'était** : lu `entreeSeuleDuTicket`, une sortie sans son paiement est toujours un achat. Retirée. **Les écrans** ont été ouverts, **les suites** jouées |

## La mesure

- trouvé par la revue : 10 (toutes corrigées)
- trouvé par le patron après livraison : 0

## Les contrôles

- **Suites base et règles pures** : vertes, dont les 23 rejouées après la revue.
- **Suites navigateur** : toutes celles qui ouvrent un écran touché, et celles
  des factures, vertes. Après la revue, rejouées sur le code final :
  `facture-a-payer` (11), `sans-banque-la-suite`, `pour-mon-comptable`,
  `photo-du-check-up`, `retour-comptable`, `dossiers-comptables`,
  `acces-comptable`, `verification-comptable`, `annulations-chez-la-comptable`,
  `autoliquidation`, `prix-negatif-partout`.
- **Rouges en chemin**, tous dans les essais : deux tickets du même montant qui
  se proposaient ensemble, un aperçu qui passait la fin d'exercice, une espace
  insécable.
- `npx tsc --noEmit` et `eslint` propres ; `npm run niveau` : 3.
- **Écrans regardés**, sur un téléphone de 390 px : la feuille d'un achat avec le
  bouton, Ma TVA, « Pour mon comptable » et « À payer », la case du paiement, une
  ligne de banque qui propose sa facture, le relevé de novembre (« Payé le
  05/12/2026 », 0,00 € sorti) et de décembre, l'aperçu de l'Excel et son onglet,
  « Mes dossiers », Terminés, la page de sa comptable, le PDF des deux mois.
- **Joués par une suite, pas regardés** : la carte d'un paiement rejeté, l'« En
  cours » vu par sa comptable, la feuille sur la fiche d'un fournisseur.
- **Pas joué** : la batterie entière. Il a dit non ; elle attend son go, et
  `main` avec elle.

## Ce qui reste ouvert

| | Qui tranche |
|---|---|
| ~~La batterie, puis `main`~~ | jouée le 23 décembre 2026 avec les deux autres lots (`docs/lot-batterie-comptable.md`, « La batterie ») |
| Un paiement noté par erreur ne se défait pas, sauf si sa comptable le rejette. Même manque que « corriger ou effacer un achat ordinaire » : un seul écran réglerait les deux | lui, sur planche |
| Un achat ou un paiement que sa comptable rejette, puis qu'il corrige, change à l'écran et dans aucun fichier : le FEC arrêté garde l'ancien, le dossier suivant n'écrit rien. D'avant ce lot pour l'achat (100 € corrigés à 10 €), vrai aussi du paiement ajouté ici (virement corrigé en espèces). Et un ticket en double que les deux copies ont mis dans un dossier arrêté ne se retire plus, même rejeté. Signalé par une autre session, rejoué ici. L'annuler au dossier suivant, comme un règlement retiré (`ARCHITECTURE.md` §752), compterait deux fois si elle corrige déjà dans son logiciel | sa comptable dit ce qu'elle fait d'un rejet ; codé ensuite par la session de la planche « La comptable corrige une ligne » (son accord du 23 décembre 2026) |
| La TVA d'une prestation de services se déduit au paiement ; Ma TVA la compte à la date de la facture, comme avant ce lot | à demander à sa comptable |
