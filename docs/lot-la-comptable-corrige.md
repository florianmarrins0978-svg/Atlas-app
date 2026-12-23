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
| 12. Les fichiers d'un compte effacé | **Trouvé par la revue, corrigé** : un dossier refait laissait ses trois fichiers derrière lui | la seconde liste des fichiers à effacer | `src/lib/objets-stockes.ts` |

### Fait autrement, et pourquoi

- **Elle ne modifie ni le PDF, ni l'Excel, ni le FEC** : elle modifie la ligne, et les trois se refont ensemble. Touchés un par un, ils finiraient par se contredire.
- **Un montant ne se retient jamais** : il vient de sa pièce.
- **Sous une ligne payée par la banque**, les crayons portent ce que dit la pièce (« Sa pièce, Station du Val », la TVA) : le libellé et le montant de la banque ne se touchent pas.
- **« Remettre comme avant » oublie aussi le « Toujours »** posé avec la correction, sinon le ticket suivant reprendrait ce qu'il vient de refuser.
- **Un ticket ajouté après l'arrêt de son mois compte au mois où il est ajouté**, dans Ma TVA comme au FEC, qui le faisait déjà. L'écran le dit au moment du scan.

## Les inventaires

| Liste | Commande | Nombre |
|---|---|---|
| fichiers de `src/` changés par ce lot | `git diff --name-only ed3452dec -- src` | 76 |
| ce qui écrit un achat, une ligne de banque ou un dossier | `grep -rnE '\.(update\|insert\|delete)\((achatsTva\|mouvementsBancaires\|dossiersComptables)\)' src --include=*.ts` | 15, lus un par un : aucun ne change une entrée arrêtée hors de `enRectifiant` |
| les gestes qui passent par la trace | `grep -rnE '(lePatronRectifie(LeVirement)?\|enRectifiant\|surUnAchat\|surLAchat\|surUneLigne\|relierLeVirement)\(' src --include=*.ts` | 29 |
| ce qui fait sortir un dossier | `grep -rn 'sortirLeDossier(\|sortirLesDossiers(' src --include=*.ts` | 9 : ses deux portes, ses deux téléchargements à elle, l'attestation, l'arrêt du suivant, Mes données |
| les lectures de Ma TVA | `grep -rnE '(tvaDeLaPeriode(Courante)?\|tvaDesAchats)\(' src --include=*.ts --include=*.tsx` | 9 |
| les feuilles partagées et leurs montages | `grep -rnE '<(CorrigeParMonComptable\|ParFournisseur\|FeuilleDuNumero\|FeuilleDesCategories\|PieceEnFeuille)\b' src --include=*.tsx` | 8 |
| les actions ouvertes à la comptable | `grep -rnE 'direDepuisSonEcran\(\|corrigerDepuisSonEcran\(' src/app --include=*.ts` | 6, dont quatre actions et les deux gestes communs |
| la promesse devenue fausse | `git grep -n 'Rien ne se modifie\|sans rien modifier' ed3452dec -- src` | 3 : l'écran, sa fiche et la preuve de la fiche ; 0 aujourd'hui |
| les fichiers d'écran touchés | `git diff --name-only ed3452dec -- src/app` | 31 |
| les écrans que le lot atteint | `npm run niveau` | 88 adresses, niveau 3 (« une migration ») |
| les suites navigateur qui ouvrent un écran touché | `grep -rln 'termines/tva\|termines/comptable\|comptable/clients\|reglages/comptes\|/comptable/' scripts --include=*e2e.ts` | 33 |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué |
|---|---|---|---|
| la trace d'une entrée arrêtée (`enRectifiant`) | `grep -rnE '\.(update\|insert\|delete)\((achatsTva\|mouvementsBancaires)\)' src` : les ventes ont déjà la leur (`src/lib/ecritures-correctives.ts`, §752) | `grep -rnE '(lePatronRectifie\|surUnAchat)\(' src` : « En double ? », « Payé par », la catégorie, le repas, la correction, le retrait, relier et détacher | `test-rectifications-db` (19), `test-facture-a-payer-db` (17), `test-dossier-sans-banque-db` (35), `test-sans-banque-la-suite-db` (49), `test-banque-db`, `test-pour-mon-comptable-db` (26) |
| le dossier suivant écrit la différence | `grep -rnE 'ecrituresDuDossier\(' src` : 3, une seule composition | `grep -rnE '(composerLeDossier\|ecrituresDuDossier)\(' src` : l'arrêt, l'aperçu, la version refaite | `test-dossiers-comptables-db` (40), `test-dossier-simule-db` (19), `test-dossier-deux-mois-db` (16), `test-ecritures-correctives` (27), `test-dossier-comptable-pdf` (31), `test-fec-au-hasard` |
| un dossier « sorti » | `grep -rn 'fichiersDuDossierArrete(' src` : 5 | `grep -rnE '(sortirLeDossier\|sortirLesDossiers)\(' src` : les téléchargements des deux côtés, le .zip, Mes données, l'attestation | `test-acces-comptables-db` (34), `test-export-entreprise`, `test-attestation-comptable-db` (9), `test-retention-effacement` (24), `test-acces-comptable-e2e` (16) |
| la correction par la comptable | `grep -rnE 'poserVerdictParJeton\(\|poserVerdictAuCabinet\(' src` : la même porte que son verdict | `grep -rnE 'corrigerDepuisSonEcran\(' src/app` : le lien et son espace | `test-corriger-chez-la-comptable-db` (13), `test-corriger-chez-la-comptable-e2e` (9), `test-actions-gardees-db`, `test-ecritures-declarees`, `test-verification-comptable-e2e` (15), `test-retour-comptable-e2e` (8) |
| les numéros et intitulés de compte | `grep -rn 'libelleDuCompte(' src` : une seule règle | `grep -rn '<FeuilleDuNumero' src` : Réglages et son écran | `test-numeros-du-comptable-e2e` (4), `test-corriger-chez-la-comptable-e2e` |
| Ma TVA | `grep -rn 'listerAchatsTva(' src` : 2, il reste à la recherche de tickets de l'assistant | `grep -rnE '(tvaDeLaPeriode(Courante)?\|tvaDesAchats)\(' src` : Ma TVA, ses deux calculettes, la carte de Terminés | `test-apres-l-arret` (8), `test-achats-tva-repo` (16), `test-achats-autoliquides-db` (6), `test-tva-calculette-e2e` (5), `test-tva-en-tete-e2e` (11), `test-tva-multiple-e2e` (9), `test-periodicite-tva-e2e` (9) |
| l'attestation périmée par une correction | `grep -rn 'attestationAJour(' src` : 2, la règle et sa lecture | `grep -rn 'derniereAttestation' src` : Mes dossiers, le lien, l'accueil | `test-attestation-comptable-db` (9, vue rouge sans la correction), `test-attestation-comptable-e2e` (7) |
| « Toujours », et ce qui le défait | `grep -rn 'categorieRetenue' src` : les deux entrées (ticket, ligne de banque), les deux rangements, et relier un ticket | `grep -rnE '(rangerLAchat\|rangerLaLigne\|relierTicket)\(' src` : la catégorie du patron, celle de sa comptable, le Check up | `test-corriger-chez-la-comptable-db` (13, quatre vus rouges avant), `test-sans-banque-la-suite-db`, `test-pour-mon-comptable-db`, `test-banque-db` (14) |
| les fichiers d'un compte effacé | `grep -rn 'fichiersQuiPartentAvec(' src` : une seule liste, celle des fichiers rangés | `grep -rn 'fichiersQuiPartentAvec(' src` : la purge d'un compte fermé | `test-objets-stockes`, `test-fermeture-compte-db` (30) |
| les feuilles sorties de `Releve.tsx` et `NumerosDeCompte.tsx` | `npx tsx scripts/test-pas-de-doublon.ts` : une seule de chaque | `grep -rnE '<(FeuilleDuNumero\|FeuilleDesCategories\|PieceEnFeuille)\b' src` : le relevé du patron, ses réglages, l'écran de sa comptable | `test-pour-mon-comptable-e2e` (15), `test-numeros-du-comptable-e2e` (4), `test-corriger-chez-la-comptable-e2e` (9) |
| les migrations 0258 et 0259 | `grep -rln 'rectifications\|dossiers_refaits\|categories_retenues' drizzle/*.sql` : elles seules | `npx tsc --noEmit` tient chaque lecture du schéma | `test-migration-0259-base-habitee` (5, vu rouge sans la valeur par défaut), `test-migrations-sous-rls`, `test-retention-effacement` ; elles ajoutent, et une seule valeur s'écrit sur l'existant : un dossier arrêté avant elles est tenu pour sorti |
| l'effacement d'un dossier d'essai | `grep -rln 'DELETE FROM dossiers_comptables' scripts` : 3, l'outil commun, et deux suites dont le dossier ne porte aucune correction | `grep -rln '_effacer-les-dossiers' scripts` : 8 | `grep -rln '_effacer-les-dossiers' scripts` : les huit, jouées une à une |

## Les contrôles

| | |
|---|---|
| `npx tsc --noEmit`, `npx eslint` sur les fichiers du lot | aucune erreur |
| suites pures et gardes du dépôt | vertes, dont `test-apres-l-arret` (8, neuve), `test-pas-de-doublon`, `test-pas-de-code-mort`, `test-pas-de-pansement`, `test-couches`, `test-mode-emploi` |
| suites base touchées | 84 jouées avant la revue, puis 25 après ses corrections : vertes |
| suites navigateur qui ouvrent un écran touché | les 33, plus `session-perimee`, `tva-multiple`, `tva-seule-garde-ses-lignes`, `onglets-termines`, `acompte-coche`, `entreprises-et-sous-traitance` : vertes au dernier passage |
| la batterie | jouée le 23 décembre 2026 avec les deux autres lots (`docs/lot-batterie-comptable.md`, « La batterie ») |

**Les deux derniers rouges ne venaient pas de l'appli.** `montants-tapes` rougissait aussi sur une copie de `main` jouée à côté : la suite lisait la base à la naissance de la ligne, avant que son prix y arrive ; il y arrive. `entreprises-et-sous-traitance`, vert sur `main`, tapait un SIRET avant que la page soit vivante, et le même geste passe avec trois secondes d'attente. Les deux suites attendent maintenant ce qu'elles mesurent.

Quatre rouges venaient de l'outillage des suites, corrigé : huit suites effaçaient un dossier d'essai sans ses corrections (`scripts/_effacer-les-dossiers.ts`, un seul outil maintenant), et l'une d'elles écrivait son code d'entrée sous un rôle qui ne voit rien.

### Les écrans regardés

Sur l'appli lancée ici, en taille de téléphone.

| Écran | Ce qu'on y voit |
|---|---|
| `/comptable/…/verifier` et le lien | la liste avec catégorie et compte, la carte et ses crayons, les cases sous la photo, « Toujours pour… », la feuille du compte, la ligne verte |
| Mes dossiers | la carte verte, la pièce, « Remettre comme avant » |
| Numéros de compte | « Par fournisseur » et sa feuille |
| Ma TVA | le mois arrêté garde ses chiffres, le mois de la correction porte « Corrigé le… » |
| Terminés | la carte « Ma TVA à déclarer » dit 600,17 €, comme la TVA collectée du même mois |
| Votre comptable | « Corriger une ligne arrêtée : vous le voyez dans Mes dossiers » |
| la page « Les corrections » du PDF | chaque ligne, ce qui change et ses comptes ; deux titres de colonne se touchaient et un trait frôlait le dernier compte, corrigés |
| les fichiers d'un dossier refait | pas regardés à l'œil : leur texte et leurs écritures sont relus par `test-corriger-chez-la-comptable-db` |

## La revue indépendante

Le skill `revue-des-oublis`, une fois le code écrit : un second agent, en lecture seule, qui n'a vu ni la conversation ni les conclusions de ce document. Quinze trouvailles, relues une par une dans le code. Les commandes du tableau sont les siennes.

| Ce qu'elle a cherché, et comment | Ce qu'elle a trouvé | Ce qui en a été fait, et ce qui a été lu pour le dire |
|---|---|---|
| 1. Le même défaut ailleurs : `git grep -n 'dossiers_refaits' -- src` | les trois fichiers d'un dossier refait restaient au stockage après l'effacement d'un compte | **corrigé à la racine** : `fermeture-compte.ts` tenait sa propre liste des fichiers (`FICHIERS_PAR_TABLE`), à côté de `src/lib/objets-stockes.ts` ; elle est partie, une seule reste (`fichiersQuiPartentAvec`). `test-fermeture-compte-db` (30) |
| 2. Les appelants : `sed -n 80,101p src/server/attestation-comptable.ts` | sa comptable lisait l'empreinte d'un fichier qui se refait quand elle signe | corrigé : tant qu'une correction attend, `empreinte` est vide et l'écran dit qu'elle se pose à la signature. `test-attestation-comptable-db` (9), vu rouge avant |
| 3. Ce que la demande voulait : `grep -n 'fournisseur' src/lib/corriger-une-ligne.ts` | le fournisseur d'un ticket payé par la banque n'avait pas de crayon, alors que son nom part au FEC | corrigé dans `ceQuiSeCorrige` et `Corriger.tsx` (« Sa pièce, Station du Val »). `test-corriger-chez-la-comptable-e2e` (9) |
| 4. Le même : `grep -n 'retenir(\|oublierLeFournisseur' -r src/server` | « Remettre comme avant » laissait rangés les tickets que « Toujours » avait rangés, et effaçait ce qu'une autre ligne retenait | **corrigé à la racine** : l'entrée garde que personne ne l'a choisie (`categorie_retenue`), et chaque ligne garde ce qu'elle a demandé ; retenir et défaire passent par le même geste (`suivreCeQuiEstRetenu`). Trouvé en le corrigeant : reliée à un ticket rangé à la main, une ligne de banque gardait la catégorie que Cause y avait posée ; corrigé (`deLaLigneOuDuTicket`) |
| 5. Les règles du dépôt : `git grep -n 'sorti_le' -- scripts` | la migration 0259 écrit sur les dossiers déjà arrêtés, sans suite sur une base habitée | la suite existe : `scripts/test-migration-0259-base-habitee.ts` (5), vue rouge sans la valeur par défaut |
| 6. La mémoire : `sed -n '341p;366,370p;453,455p' src/server/dossier-comptable.ts` | un commentaire disait que l'aperçu n'écrit rien | corrigé sur `composerLeDossier` : il ferme le dossier d'avant quand celui-ci ne peut plus se refaire |
| 7. La mémoire : `git grep -n 'dossier rangé ne change plus'` | l'assistant répondait encore « un dossier rangé ne change plus » | corrigé dans `src/lib/fiches-mode-emploi/comptable.ts` et `docs/assistant-questions-reponses.md` |
| 8. La mémoire : `node scripts/verifier-memoire.mjs`, puis chaque nom supprimé cherché | cinq phrases périmées | corrigées dans `ARCHITECTURE.md` et `HANDOVER.md` |
| 9. Les listes : `grep -rnE '(surUneLigne\|surLAchat\|lePatronRectifieLeVirement\|relierLeVirement)\(' src` | la commande des gestes en rendait 13 au lieu de 29 | corrigée : `lePatronRectifie(LeVirement)?`, `surUneLigne`, `surLAchat` et `relierLeVirement` y sont |
| 10. Les listes : `grep -rnE 'tvaDeLaPeriode(Courante)?\(\|tvaDesAchats\(' src` | la commande de Ma TVA ne rendait pas les calculettes | corrigée ici et au §766 d'`ARCHITECTURE.md` |
| 11. Les doublons : `grep -rn 'FeuilleDuCompte' src` | le composant neuf portait le nom d'un autre | renommé `FeuilleDuNumero.tsx` |
| 12. Les suites : `grep -rln 'termines/tva\|termines/comptable\|comptable/clients\|reglages/comptes\|/comptable/' scripts --include=*e2e.ts`, comparée aux noms de ce document | vingt suites navigateur sans mention | les trente-trois sont jouées : `npx tsx scripts/test-<nom>.ts`, une à une (« Les contrôles ») |
| 13. Les écrans : `grep -ciE 'npm run voir\|regardé'` sur ces sections | aucun écran dit regardé | `npm run voir`, « Les écrans regardés » au-dessus |
| 14. Le document : `ls docs/lot-la-comptable-corrige.*` | pas de page | faite : `node scripts/md-en-page.mjs docs/lot-la-comptable-corrige.md` |
| 15. La planche : `grep -n 'dossier en cours' TODO.md docs/lot-planche-la-comptable-corrige.md` | dans le dossier en cours, sa comptable lit et ne corrige pas, quand la planche annonçait le même panneau | **laissé ouvert**, écrit dans `TODO.md` : elle corrige ce qu'il a arrêté ; corriger pendant qu'il saisit encore est un autre choix, à lui |
| Ce qu'elle n'a pas pu vérifier | aucune suite jouée, aucun écran ouvert ; les adresses de `npm run niveau` non recomptées ; `NumerosDeCompte.tsx` relu en partie | les 2, 3 et 4 vues rouges sur le code d'avant par `test-attestation-comptable`, `test-corriger-chez-la-comptable-db` et `-e2e` ; les adresses recomptées par `npm run niveau` ; Numéros de compte joué par `test-numeros-du-comptable-e2e` (4) |

## La mesure

- trouvé par la revue : 15 (14 corrigées, une laissée à son choix)
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert

| | Qui |
|---|---|
| ~~la batterie, commune aux trois lots de la branche, puis `main`~~ | jouée le 23 décembre 2026 avec les deux autres lots (`docs/lot-batterie-comptable.md`, « La batterie ») |
| une correction faite avant cette version, dans un dossier déjà arrêté, ne se rattrape pas toute seule : rien n'avait gardé l'ancien montant. Ne pas arrêter son dossier d'ici là | lui |
| dans Ma TVA, un règlement de client retiré ou noté après l'arrêt change encore le mois déjà déclaré, barré et expliqué (sa planche du 26 septembre 2026), quand le FEC l'écrit au dossier suivant | lui, sur planche |
| dans le dossier en cours, sa comptable lit et ne corrige pas | lui, s'il le veut |
