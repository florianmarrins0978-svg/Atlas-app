# La facture d'acompte, dans chaque dossier, à son numéro

Lot du 23 décembre 2026, sur la branche `claude/lucid-turing-glv8jy`, parti de
`origin/main` (cb0f6d5dd, la planche). Niveau 3 (`npm run niveau`) : la
batterie entière est exigée, sur son « oui ».

## La demande

Sa réponse à la question 14, le 23 décembre 2026 :

> Oui, oui, il faut que elle y soit. Dans chacun des dossiers d'ailleurs, je pense.

Puis, sur la planche `appli/soignee/factures-d-acompte-au-dossier.html`
(A : au registre, à son rang, hors du total ; B : un tableau à part) :

> À

Et pendant le lot :

> Pas de Doublon pa de rustine tout fonctionne correctement et sans rien cassé ailleurs ?

Puis, à la question « une ligne de banque payée par un acompte qui a sa
facture d'acompte : qu'elle dise « Facture d'acompte F… » et l'ouvre ? » :

> 2 oui
> Et pareille pour les factures que ça les ouvres

Lu ainsi : oui à cette question ; et une ligne payée par une facture l'ouvre
aussi, partout où la ligne se lit (son relevé, le lien de sa comptable, son
espace). Le « 2 oui » ne vaut pas pour la batterie : elle attend un « oui »
qui la nomme.

« Dans chacun des dossiers », lu ainsi : chaque dossier porte les factures
d'acompte faites dans sa fenêtre (`dansLeDossier`, comme toute saisie), et le
dossier de la facture des travaux nomme celle qu'elle reprend. Il peut le
corriger.

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| Le registre du PDF la montre à son numéro, hors du total, au 4191 | fait | `src/server/pdf/dossier-comptable-pdf.ts` (`registreEnSuite`, `sousLeClient`) ; `scripts/test-dossier-comptable-pdf.ts`, « la facture d'acompte se lit à son numéro » |
| La facture des travaux dit « Moins l'acompte F… », au PDF et à l'Excel | fait | `moinsLesAcomptes` (`src/lib/dossier-du-comptable.ts`), par `piecesDesAcomptes` ; tests du PDF et de l'Excel, et `test-facture-d-acompte-db.ts` sur le dossier composé en base |
| « Nouveau depuis votre passage » la compte | fait (trouvé par la revue) | `enCoursDepuis` ; `test-facture-d-acompte-db.ts` |
| Le sommaire compte « 2 factures, 1 facture d'acompte », sans la compter au total | fait | `piecesDuRegistre` ; même test |
| L'onglet Ventes de l'Excel : à son rang, compte 4191, totaux sans elle | fait | `src/lib/excel-du-dossier.ts` (totaux en `SUMIF` sur le compte des ventes) ; `scripts/test-dossier-trois-fichiers.ts`, « l'Excel range la facture d'acompte » |
| Chez sa comptable, en cours : parmi les factures, comptée à part, ouverte en PDF | fait | `rangsDuDossierEnCours`, `situationDeLaRangee`, `pieceDuRang` (`src/lib/acces-comptable.ts`) ; `clesDesVentes` ; suites pure, base et navigateur |
| La recherche de l'exercice la trouve (numéro, sa fin, son devis) | fait | `numeroDuRang` connaît « acompte- » ; `test-acces-comptable.ts`, `test-facture-d-acompte-db.ts`, `test-factures-d-acompte-chez-la-comptable-e2e.ts` |
| Le .zip l'emporte sous Ventes, « facture-d-acompte-<numéro>.pdf » | fait | `src/lib/zip-du-dossier.ts` ; `zipPourLeComptable` dans l'ordre des numéros ; `test-zip-du-dossier.ts`, `test-facture-d-acompte-db.ts` (dossier arrêté, sous `atlas_app`) |
| Un autre client de la même comptable ne la lit ni ne l'ouvre | fait | `test-facture-d-acompte-db.ts`, sous `atlas_app` |
| Le lien par jeton | rien à faire pour le registre | il n'a pas de registre (`verification-comptable.ts` ne lit que les lignes et les annulations) |
| La ligne de banque d'un acompte se dit « Facture d'acompte F… » quand elle existe | fait | `motDeLAcompte` (`src/lib/pour-mon-comptable.ts`), la facture d'acompte lue par son règlement (`lireLesLignes`, `src/server/repositories/pour-mon-comptable.ts`) ; partout où la ligne se lit : son relevé, le lien, l'espace de sa comptable, le PDF, l'Excel ; `test-acompte-par-la-banque-db.ts`, `test-acces-comptable.ts` |
| Cette ligne ouvre sa facture d'acompte, et la ligne payée par une facture ouvre sa facture | fait | une règle, `venteDeLaLigne` ; son relevé (`pieceDuPatron`), le lien (`venteParJeton`), l'espace (`rangsDuDossierEnCours`, `pieceDuRang`), l'écran de vérification (onglet « Facture d'origine ») ; `test-acompte-par-la-banque-db.ts`, `test-dossiers-comptables-db.ts`, `test-acces-comptable.ts` |

**Ce que la correction a supprimé :**

- La seconde lecture de la table `factures_d_acompte` pour le FEC. `piecesDesAcomptes` (dépôt) est devenu une fonction pure de `src/lib/`, tirée de la même lecture que le registre. Une table ne se lit plus de deux façons.
- La copie de la même lecture côté cabinet. `lireLesFacturesDAcompte(tx)` sert les deux portes : le patron par `withEntreprise`, le cabinet dans sa transaction déjà posée.
- `numerosDesAcomptes`, le premier essai du PDF, remplacé par `piecesDesAcomptes`.
- `factureAnnuleeParJeton`, qui n'ouvrait par le lien que la facture d'une annulation, devient `venteParJeton` : la même porte ouvre aussi la vente qu'une ligne paie. Pas de seconde route.
- La lecture d'une demande « facture-… », « avoir-… », « acompte-… » était écrite deux fois (`pieceDuRang`, `numeroDuRang`), et l'aurait été deux fois de plus. Elle est une seule règle, `venteDemandee`.
- « reçu avant la facture » était écrit au PDF et au justificatif du FEC : une règle, `origineDeLAcompte`.
- `clesDesVentes` n'est pas copiée pour le relevé du patron : elle descend dans `ventes-du-dossier.ts`, que le relevé et le cabinet lisent déjà.
- Quatre copies dans les suites, mises en commun :
  - `contexte` et `entrer` du test des annulations, devenus `scripts/_cabinet-de-test.ts`, puis, à la fusion avec le lot de la comptable qui corrige, `scripts/_session-de-la-comptable.ts`, où ce lot les avait déjà ;
  - `poserLeCode` de `test-acces-comptables-db.ts`, et l'`UPDATE` du code de connexion des deux suites navigateur de la comptable, au même endroit ;
  - `effacer`, devenu `scripts/_entreprise-d-essai.ts` ;
  - `devisParti` et `acompteNote`, devenus `scripts/_facture-d-acompte.ts`.

**Fait autrement ou refusé :**

- Le total de l'Excel était `SUM`. Il devient `SUMIF` sur le compte des ventes. Une ligne au 4191 dans la plage, sous un `SUM`, aurait compté deux fois dès que sa comptable recalcule.
- La phrase sous le registre s'accorde : « Une facture d'acompte attend… » ou « Les factures d'acompte attendent… ». Le prototype la mettait au singulier pour deux.
- Je n'ai pas ajouté de filtre par entreprise dans la lecture du cabinet. Elle passe par la RLS comme celle des factures (`lireFacturesDuDossier`). Le serveur d'essai, en superutilisateur, la traverse ; la suite base sous `atlas_app` prouve l'isolation.

## Les inventaires

| Liste | Commande | Nombre |
|---|---|---|
| Les fonctions que le lot touche, et les fichiers de `src/` qui les appellent | `for f in feuillesDuDossier composerDossierComptable rangsDuDossierEnCours clesDesVentes piecesDesAcomptes fichiersDuZip pieceDuRang registreEnSuite estUneFactureDAcompte lireLesFacturesDAcompte numeroDuRang situationDeLaRangee ventesEnMots moinsLesAcomptes ventesEmisesDepuis venteDeLaLigne venteDemandee venteParJeton pieceDuPatron motDeLAcompte origineDeLAcompte factureQuiNommeLAcompte lignesAVerifier; do git grep -l "\b$f(" -- src; done \| sort -u \| wc -l` | 23 fonctions, 20 fichiers depuis la fusion (24 et 19 à la livraison du lot, qui portait encore `facturesDAcompteDeLEntreprise`), tous relus ; `numeroDuRang` de `test-services-a-la-personne-db.ts` est une autre fonction, locale à ce test |
| Les fichiers par où un dossier se lit | `git grep -ln "dossierDuCabinet\|composerLeDossier(\|lireLesFacturesDAcompte" -- src` | 5 : l'aperçu du patron (sa page et la route de son PDF), `dossier-comptable.ts` (l'arrêt : PDF, Excel, FEC), `acces-comptables.ts` (en cours, nouveautés, recherche, pièce, .zip), `factures-d-acompte.ts` (la lecture) ; tous passent par la même lecture |
| Les suites base de la ligne et de sa vente | `git grep -l "motDeLAcompte\|motDeLaPiece\|venteDeLaLigne\|pieceDuPatron\|venteParJeton\|clesDesVentes\|lignesAVerifier\|rangsDuDossierEnCours\|lignesDuReleve\|releveDesJours" -- 'scripts/test-*.ts' \| grep -v e2e` | 12 ; ajoutées aux 25 avec `test-chartes-lisibles`, `test-chiffre-dans-la-case` et `test-categories-comptables` : 33 suites |
| Les suites base touchées | `git grep -l "fichiersDuZip\|clesDesVentes\|zipPourLeComptable\|feuillesDuDossier\|composerDossierComptable\|rangsDuDossierEnCours\|pieceDuDossierAuCabinet\|piecesDeLExercice\|dossierEnCoursDuClient\|composerLeDossier\|arreterLeDossier\|facturesDAcompte" -- 'scripts/test-*.ts' \| grep -v e2e` | 20, plus 5 gardes (`test-accord`, `test-pas-de-doublon`, `test-pas-de-code-mort`, `test-couches`, `test-pas-de-pansement`) : 25 |
| Les suites navigateur des écrans de la comptable | `grep -l "termines/comptable\|comptable/clients\|/comptable/\${" scripts/*-e2e.ts` | 14, plus `test-facture-d-acompte-e2e.ts`, `test-acompte-coche-e2e.ts`, `test-acomptes-notes-e2e.ts` et `test-tva-virement-de-la-banque-e2e.ts` : 18 |
| Les écrans que le niveau rend | `npm run niveau \| grep "Écrans atteints" \| tr ',' '\n' \| wc -l` | 57 écrans atteints ; regardés : l'écran Ventes en cours de la comptable, l'écran de vérification sur la ligne d'un acompte (onglet « Facture d'origine »), tous deux par `test-factures-d-acompte-chez-la-comptable-e2e.ts` ; son relevé, la ligne d'un virement ouverte sur « Ouvrir la facture » (`test-tva-virement-de-la-banque-e2e.ts`) ; le registre du PDF (`pdftoppm` sur l'exemple de la planche) ; les autres, par les 18 suites navigateur |
| Ce qui lit la vente qu'une ligne paie | `git grep -l "venteDeLaLigne(\|venteDemandee(\|venteParJeton(\|pieceDuPatron(\|motDeLAcompte(\|factureQuiNommeLAcompte(" -- src \| wc -l` | 10 fichiers : son relevé (page et route), le lien (route, `verification-comptable.ts`, `lignes-a-verifier.ts`), l'espace (`acces-comptable.ts`), le PDF et le justificatif du FEC (`dossier-comptable.ts`, `dossier-comptable-pdf.ts`), la lecture des lignes et la règle (`pour-mon-comptable.ts`, dépôt et `src/lib/`) |
| Les copies mises en commun dans les suites | `grep -ln "empreinteDuCode(" scripts/*.ts` et `grep -ln "session_replication_role = replica" scripts/*.ts` | 3 copies du code de la comptable et 1 de l'effacement, mises en commun ; les deux autres `session_replication_role` vieillissent une facture, une autre chose |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui l'emploie | Ce qui a été joué |
|---|---|---|---|
| `DonneesDossier` reçoit `facturesDAcompte` et `piecesDesAcomptes` | tout appelant de `composerDossierComptable` | `dossier-comptable.ts`, deux tests de PDF, trois générateurs de planche, tous mis à jour | `npx tsc --noEmit` (0) ; `test-dossier-comptable-pdf.ts`, `test-photos-debout-pdf.ts` |
| Le registre du PDF : les rangées en suite, la hauteur d'une rangée | une facture sans chantier, un chantier long, « en partie » sous le payé (sa seconde ligne) : `grep -n "yb - 11" src/server/pdf/dossier-comptable-pdf.ts` | `registre()` | la hauteur d'avant rendue (`Math.max(1, …)`), le chantier coupé comme avant ; `test-dossier-comptable-pdf.ts` 32/32 ; le registre regardé |
| L'Excel : `facturesDAcompte`, `piecesDesAcomptes`, totaux en `SUMIF` | tout total de l'onglet Ventes : `grep -n "somme(\|sommeDesVentes(" src/lib/excel-du-dossier.ts` | 3 appelants de test, un générateur, `dossier-comptable.ts` | `test-dossier-trois-fichiers.ts` (la formule lue), `test-achats-par-la-piece.ts`, `test-dossier-simule-db.ts` |
| `PieceDUnRang` et `VenteDuZip` connaissent « acompte » (`GenreDeVente`) | tout lecteur du genre d'une vente : `git grep -n '"facture" \| "avoir"' -- src` | `clesDesVentes` (les trois genres), `venteParJeton` (facture et facture d'acompte, jamais l'avoir), la route de la pièce (le rang tel quel), `ventesEmisesDepuis` (factures et avoirs ; les factures d'acompte se comptent à côté) | `test-acces-comptable.ts`, `test-zip-du-dossier.ts`, `test-facture-d-acompte-db.ts` |
| `situationDeLaRangee` et le sommaire du PDF : `ventesEnMots` | toute phrase qui compte des ventes : `git grep -n "\"facture\", \"factures\"" -- src` | l'écran en cours, le sommaire du PDF : `git grep -n "ventesEnMots(" -- src` | `test-accord.ts`, `test-acces-comptable.ts`, `test-dossier-comptable-pdf.ts` |
| `piecesDesAcomptes` devient une fonction pure, lue du registre | le FEC, qui la prenait au dépôt : `git grep -n "piecesDesAcomptes(" -- src scripts` | `dossier-comptable.ts` | `test-fec-acomptes.ts`, `test-facture-d-acompte-db.ts` |
| Les outils de test mis en commun | les suites qui les copiaient : `grep -ln "empreinteDuCode(\|session_replication_role = replica" scripts/*.ts` | `test-annulations-chez-la-comptable-db.ts`, `test-acces-comptables-db.ts`, `test-annulations-chez-la-comptable-e2e.ts`, `test-facture-d-acompte-db.ts` | `npx tsx scripts/test-annulations-chez-la-comptable-db.ts` (7), `npx tsx scripts/test-acces-comptables-db.ts` (34), `npx tsx scripts/test-facture-d-acompte-db.ts`, et `test-annulations-chez-la-comptable-e2e.ts` dans les 15 suites navigateur : vertes |
| `motDeLAcompte` : la facture d'acompte nomme la ligne | toute phrase de la ligne d'un acompte : `git grep -n "motDeLAcompte(\|reçu avant la facture" -- src` | son relevé (`page.tsx`), l'espace et le lien (`motDeLaPiece`), le PDF (`nomDeLaPiece`), le justificatif du FEC et de l'Excel (`justificatifDe`) | `test-acces-comptable.ts`, `test-acompte-par-la-banque-db.ts`, `test-dossier-comptable-pdf.ts` (« Facture d'acompte F2026-000030, émise par Cause ») |
| Une ligne d'un dossier arrêté garde son nom | tout ce qui relit un dossier arrêté : `git grep -n "reponsesALArret\|arretQuiRange(" -- src` | `completer` (`pour-mon-comptable.ts`) | `factureQuiNommeLAcompte` ; `test-acompte-par-la-banque-db.ts` (faite après l'arrêt, elle ne renomme rien et ne s'ouvre pas par le lien), `test-acces-comptable.ts` |
| `venteDeLaLigne`, `venteDemandee` : la vente qu'une ligne paie s'ouvre | chaque porte qui ouvre une pièce : `git grep -n "pieceDeLaLigne(" -- src` | son relevé (`pieceDuPatron`, `page.tsx`), le lien (`venteParJeton`), l'espace (`pieceDuRang`), l'écran de vérification (`lignesAVerifier`, `Piece`) ; `pieceDeLaLigne` ne change pas, ni donc le .zip ni « Nouveau » | `test-acces-comptable.ts`, `test-acompte-par-la-banque-db.ts`, `test-dossiers-comptables-db.ts` (une facture : relevé et lien), `test-factures-d-acompte-chez-la-comptable-e2e.ts`, `test-tva-virement-de-la-banque-e2e.ts` |
| `clesDesVentes` descend dans `ventes-du-dossier.ts` ; `factureAnnuleeParJeton` devient `venteParJeton` | leurs appelants : `git grep -n "clesDesVentes(\|venteParJeton(\|factureAnnuleeParJeton" -- src scripts` | `acces-comptables.ts`, `verification-comptable.ts`, `pour-mon-comptable.ts`, la route du lien, `test-annulations-chez-la-comptable-db.ts` | `npx tsx scripts/test-annulations-chez-la-comptable-db.ts` (7), `npx tsc --noEmit` (0) ; l'ancien nom reste dans le document d'un lot passé (`docs/lot-annulations-chez-la-comptable.md`), laissé tel quel : il raconte ce lot-là |
| Le serveur d'essai traverse la RLS | toute suite navigateur qui compte les ventes : `grep -ln "rangee-ventes" scripts/*-e2e.ts` | la nouvelle suite navigateur, et celle des annulations, déjà mesurée ainsi : `grep -ln "rangee-ventes" scripts/*-e2e.ts` | elle se mesure sur les rangs de son client ; l'isolation, par la suite base sous `atlas_app` |

## La revue indépendante

Le skill `revue-des-oublis`, une fois, sur le lot entier (`origin/main` et les fichiers non suivis).

| Cherché | Trouvé | Ce que la session en a fait |
|---|---|---|
| Le même défaut ailleurs : `git grep -n '"facture" \| "avoir"' -- src` | 1. « Nouveau depuis votre passage » ne comptait pas les factures d'acompte (`enCoursDepuis`, `src/server/repositories/acces-comptables.ts`) | **Corrigé** : `dossier.facturesDAcompte` comptées par `creeeLe` ; essai base « la compte parmi les pièces ajoutées », saboté rouge |
| Le diff du PDF : `git diff $(git merge-base origin/main HEAD) -- src/server/pdf/dossier-comptable-pdf.ts` | 2. Une rangée sans chantier perdait sa hauteur, et le chantier long passait à la ligne (avant : `(r) => (r === null ? 22 : 28)`, `f9ccb6cd0`) | **Corrigé** : le chantier reste coupé sur sa ligne, la rangée garde au moins sa ligne, seule la mention de la facture d'acompte s'ajoute ; et « moins l'acompte » sans majuscule quand il n'y a pas de chantier, corrigé aussi ; `test-dossier-comptable-pdf.ts` 32/32, le registre regardé |
| Les commentaires : `sed -n 975,996p src/server/pdf/dossier-comptable-pdf.ts` | 3. Le commentaire de `registre()` était au-dessus de `piecesDuRegistre` | **Corrigé** : `piecesDuRegistre` avant le commentaire, `src/server/pdf/dossier-comptable-pdf.ts` |
| Les doublons : `git grep -n "\"facture d'acompte\", \"factures d'acompte\"" -- src` | 4. Les mêmes mots écrits au PDF et à l'écran | **Corrigé** : une règle, `ventesEnMots` (`src/lib/dossier-du-comptable.ts`) ; `test-acces-comptable.ts`, `test-dossier-comptable-pdf.ts` |
| La demande : `grep -n "reprises\|moins l'acompte" src/lib/excel-du-dossier.ts src/server/pdf/dossier-comptable-pdf.ts` | 5. L'Excel ne nommait pas la facture d'acompte sous la facture des travaux | **Corrigé** : une règle, `moinsLesAcomptes`, pour le PDF et l'Excel ; `test-dossier-trois-fichiers.ts`, saboté rouge |
| Les listes : les commandes des inventaires rejouées, la première `for f in … ; do git grep -l "\b$f(" -- src; done \| sort -u` | 6. Les nombres des deux premiers inventaires ne sortaient pas de leurs commandes | **Corrigé** : chaque commande rejouée, son nombre écrit tel quel (« Les inventaires ») ; `git grep -ln "dossierDuCabinet\|composerLeDossier(" -- src` rend 5 fichiers |
| Les écrans : `npm run niveau` | 7. Aucun écran regardé dans le document | **Regardés** : l'écran Ventes en cours (capture de la suite navigateur) et le registre du PDF ; la carte « Nouveau » de `/comptable` : pas regardée, son compte prouvé par `test-facture-d-acompte-db.ts`, son écran par `test-acces-comptable-e2e.ts` |
| Les commentaires : `sed -n 612,655p src/server/repositories/acces-comptables.ts` | 8. `pieceDuDossierAuCabinet` et `clesDesVentes` ne parlaient pas de la facture d'acompte | **Corrigé** : leurs commentaires, `src/server/repositories/acces-comptables.ts` |
| ce qu'elle n'a pas pu vérifier : `ouvrirLeClient`, dans `src/server/repositories/acces-comptables.ts` | si la transaction du cabinet pose l'entreprise avant de lire | joué : `npx tsx scripts/test-facture-d-acompte-db.ts`, sous `atlas_app` : un autre client de la même comptable ne la lit ni ne l'ouvre |
| ce qu'elle n'a pas pu vérifier : `motDeLaPiece`, `src/lib/pour-mon-comptable.ts` | une ligne de la banque payée par un acompte qui a sa facture d'acompte ne l'ouvre pas | **Laissé ouvert, et dit** : lu `motDeLaPiece` et `motDeLAcompte` (`src/lib/pour-mon-comptable.ts`) ; le mot de la ligne est le même pour lui, le lien et le PDF ; c'est son choix (dernière section) |

**Seconde revue**, le même skill, sur le complément (sa réponse « 2 oui, et pareille pour les factures »), `git diff HEAD` :

| Cherché | Trouvé | Ce que la session en a fait |
|---|---|---|
| Ce qu'un dossier arrêté relit : `sed -n 640,660p src/server/repositories/pour-mon-comptable.ts`, `grep -n "Rangée par un dossier arrêté" ARCHITECTURE.md` | 9. Une facture d'acompte faite après l'arrêt renommait la ligne déjà rangée, et le lien l'ouvrait | **Corrigé** : `factureQuiNommeLAcompte` (`src/lib/pour-mon-comptable.ts`) ne nomme la ligne d'un dossier arrêté que par une facture d'acompte faite avant l'arrêt ; `npx tsx scripts/test-acompte-par-la-banque-db.ts` et `test-acces-comptable.ts`, sabotés rouges |
| La règle de priorité : `git grep -n "venteDeLaLigne(" -- src` | 10. « La pièce jointe d'abord, sinon la vente » écrite quatre fois, avec deux conditions | **Corrigé** : `venteDeLaLigne` ne rend la vente que si aucune justification ne passe avant, comme son mot (`motDeLaPiece`) ; `lignes-a-verifier.ts` l'appelle sans condition à elle ; `test-acces-comptable.ts` (une ligne au motif n'ouvre pas sa facture) |
| Les écrans : `git diff HEAD --stat -- 'scripts/*e2e*'` | 11. Les nouvelles ouvertures ni jouées au navigateur ni regardées | **Joué et regardé** : `test-factures-d-acompte-chez-la-comptable-e2e.ts` (espace et écran de vérification d'un dossier arrêté, PDF 200), `test-tva-virement-de-la-banque-e2e.ts` (son relevé, PDF 200) ; captures `/tmp/atlas-vu/facture-d-acompte-a-l-origine.png` et `releve-ouvre-la-facture.png` regardées |
| Le texte au PDF : `git grep -n "Facture d'acompte F" -- scripts` | 12. Aucun test ne lisait « Facture d'acompte F…, émise par Cause » au PDF | **Corrigé** : `test-dossier-comptable-pdf.ts`, un dossier à part (le premier garde ses chiffres) ; saboté rouge |
| Les listes : la boucle de l'inventaire 1 rejouée, `npm run niveau` | 13. Inventaires non rejoués (10 au lieu de 12 fichiers, 37 au lieu de 57 écrans) | **Corrigé** : rejoués après les corrections, `… \| wc -l` : 24 fonctions, 19 fichiers ; 57 écrans |
| La mémoire : `sed -n 44680,44692p ARCHITECTURE.md`, `git diff HEAD --stat -- TODO.md` | 14. §761 et `TODO.md` disaient « Acompte du devis » pour toujours | **Corrigé** : les deux phrases disent la facture d'acompte, avec un renvoi à §767 (§764 avant la fusion des lots) (`grep -n "dès qu'elle est faite" ARCHITECTURE.md TODO.md`) |
| Les commentaires : `git grep -n "factureAnnuleeParJeton" -- .` | 15. Les commentaires de `porte.ts` et de la route du relevé étaient périmés | **Corrigé** : les deux commentaires ; l'ancien nom reste dans `docs/lot-annulations-chez-la-comptable.md`, document d'un lot passé, laissé tel quel |
| Le PDF absent : `sed -n 740,763p src/server/repositories/ventes-du-dossier.ts` | 16. Son relevé montre « Ouvrir la facture » sans savoir si le PDF est rangé | **Écarté** : l'émission écrit le PDF dans la transaction qui la fait émise (`src/server/repositories/factures.ts:2819`), et la facture d'acompte ne s'enregistre pas sans lui (`pdf_storage_key` `NOT NULL`, `src/server/db/schema.ts`, table `factures_d_acompte`) ; un PDF absent ne vient que d'une base abîmée, que l'espace de la comptable ne couvre pas non plus |
| ce qu'elle n'a pas pu vérifier : `src/app/termines/comptable/[periode]/page.tsx:76` | si la ligne d'un acompte peut montrer « Ce n'est pas la bonne facture » | lu : `defaisable: !seul && l.justification !== null` ; la ligne d'un acompte n'a pas de justification posée (`venteDeLaLigne` exige la même chose) : le bouton n'y est pas ; vu sur la capture du relevé |
| ce qu'elle n'a pas pu vérifier : `src/lib/pour-mon-comptable.ts`, `factureQuiNommeLAcompte` | si une facture d'acompte faite après l'arrêt changeait l'empreinte d'un dossier vérifié | rendu sans objet par la trouvaille 9 : la ligne rangée ne change plus (`npx tsx scripts/test-acompte-par-la-banque-db.ts`) ; pas joué sur une attestation signée : pas vérifié |


## La mesure

- trouvé par la revue : 16 (8 à la première, 8 à la seconde)
- trouvé par le patron après livraison : 0

**Les contrôles :**

- `npx tsc --noEmit` : 0 erreur.
- Les 25 suites base de l'inventaire 3, sur base montée : 25/25 vertes, rejouées après les corrections de la première revue.
- Les 15 suites navigateur de l'inventaire 4 : 15/15 vertes, elles aussi rejouées après ces corrections.
- Après le complément et la seconde revue : les 33 suites base (les 25, plus celles de la ligne et de sa vente) : 33/33 vertes ; les 18 suites navigateur : 17/18 au premier passage, puis la rouge rejouée deux fois, verte deux fois (voir ci-dessous).
- La rouge : `test-factures-d-acompte-chez-la-comptable-e2e.ts`, dans son propre montage. La suite lit en superutilisateur ; elle a pris l'acompte d'un devis de même numéro chez une autre entreprise d'essai (`test-acompte-coche-e2e.ts`). Elle choisit maintenant son devis par son client aussi. Rejouée avec `test-acompte-coche-e2e.ts` avant elle : 2/2, deux fois.
- La nouvelle suite navigateur a d'abord été rouge. Le serveur d'essai, qui traverse la RLS, lisait les factures d'acompte d'une autre entreprise d'essai portant le même numéro. Elle se mesure maintenant sur les rangs de son client (voir « Ce que chaque modification peut casser ailleurs »).
- La batterie entière : pas jouée. Elle attend son « oui ».
- Chaque nouveau test a été vu rouge sur un code saboté, puis le code a été rendu.

| Sabotage | Test rouge |
|---|---|
| la liste sans ses factures d'acompte | `test-acces-comptable` |
| le compte « acompte- » faussé | `test-acces-comptable` |
| `numeroDuRang` sans « acompte » | `test-acces-comptable` |
| le nom du .zip | `test-zip-du-dossier` |
| `SUM` au lieu de `SUMIF` | `test-dossier-trois-fichiers` |
| le compte 706 au lieu de 4191 | `test-dossier-trois-fichiers` |
| le registre du PDF sans elles | `test-dossier-comptable-pdf` |
| « Moins l'acompte » retiré | `test-dossier-comptable-pdf` |
| « Moins l'acompte » retiré de l'Excel | `test-dossier-trois-fichiers` |
| les factures d'acompte retirées du compte des nouveautés | `test-facture-d-acompte-db` |
| `venteDeLaLigne` sans la facture d'acompte | `test-acompte-par-la-banque-db` |
| `motDeLAcompte` qui ignore la facture d'acompte | `test-acompte-par-la-banque-db` |
| la ligne de l'espace qui n'ouvre que la facture | `test-acces-comptable` |
| `venteParJeton` qui n'ouvre que les annulations | `test-acompte-par-la-banque-db` |
| `pieceDuPatron` qui n'ouvre pas la vente | `test-dossiers-comptables-db` |
| `origineDeLAcompte` qui dit toujours « reçu avant la facture » | `test-dossier-comptable-pdf` |
| `factureQuiNommeLAcompte` qui oublie l'arrêt | `test-acompte-par-la-banque-db`, `test-acces-comptable` |
| la clé de son PDF jamais lue | `test-facture-d-acompte-db`, deux essais |

- L'écran vu : `/comptable/clients/<accès>/en-cours?rangee=ventes`, à 390 px.
  - Ce qui s'y lit : « Facture d'acompte n° F2026-000001 », le client, « Devis … », 360,00 €.
  - Sur un téléphone, le numéro passe à la ligne au tiret, comme tout nom long de cette liste.

## Ce qui reste ouvert, et qui le tranche

- ~~La batterie entière~~ : jouée le 23 décembre 2026 avec les deux autres lots (`docs/lot-batterie-comptable.md`, « La batterie »).
- **La question 14 de `appli/soignee/questions-au-comptable.html`** pose encore la question à sa comptable. Sa réponse à lui y est-elle à écrire ? C'est à lui de le dire.
