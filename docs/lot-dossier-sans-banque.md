# Le dossier comptable se remplit sans banque

21 décembre 2026. Ta règle du 20 décembre, ton choix B du 21 et tes quatre
réponses du soir, codés. Niveau 3 : pas de batterie, à ta demande ; rien n'est
sur `main`.

## Le verdict

| | Verdict | Ce que la correction a supprimé | Fichier |
|---|---|---|---|
| Un ticket scanné, photographié ou tapé, sans banque | **Entre au dossier de sa date** : FEC (journal des achats), Excel, PDF, et chez ta comptable. Avant, un achat n'entrait que par la ligne de banque que son ticket justifiait : sans banque, aucun | le chemin unique « ligne de banque, puis son ticket » : la composition lit désormais la lecture du dossier | `src/lib/achats-par-la-piece.ts`, `src/server/dossier-comptable.ts` |
| « Payé par » (B) | **Codé** : quatre boutons verts deux par deux sous « Total payé » ; chèque, virement, carte au 512, espèces au 530, rien s'il n'est pas dit (la dette au fournisseur reste ouverte) | rien n'avait à partir : aucun achat ne savait comment il était payé (migration 0250, colonne vide d'abord) | `src/app/termines/tva/FeuilleAchat.tsx`, `drizzle/0250_moyen_d_un_achat.sql` |
| Aucune sélection en noir sur la feuille d'un achat | **Codé** : la nature et le taux d'une autoliquidation prennent le même bouton vert | les deux styles noirs de la feuille | `src/app/termines/tva/FeuilleAchat.tsx` |
| Un achat jamais écrit deux fois | **Tenu** : le ticket s'écrit une fois, dans le dossier de sa date ; une ligne arrivée après solde le fournisseur, ou n'écrit rien si « Payé par » l'a déjà payé | le second chemin par lequel une ligne écrivait la charge d'un ticket déjà rangé | `src/lib/achats-par-la-piece.ts` |
| Les dossiers déjà arrêtés | **Gardent leur règle** (0245 : vide, l'ancienne) ; un ticket qu'ils n'ont pas écrit entre au premier dossier de la nouvelle | | `drizzle/0245_achats_par_la_piece.sql` |
| Voir le dossier en temps réel, toi et elle | **Codé** : ton écran sans banque montre le dossier en cours, compte ses pièces (« 3 achats, 2 règlements ») au lieu de « Tout est justifié », et « Voir le dossier » s'ouvre sans l'arrêter. Chez elle, Achats et frais lit les tickets, Ventes ajoute les factures d'avant payées pendant le dossier avec leur jour | le bloc « Aucune banque reliée » qui remplaçait le dossier en cours | `src/app/termines/comptable/DossierEnCours.tsx`, `src/server/repositories/acces-comptables.ts` |
| La case « Pour mon comptable » de Terminés | **Corrigée, le même défaut que le point** : sans banque, elle disait toujours « Tout est justifié » ; elle dit désormais ce que dit le point de ton écran (« 3 achats, 2 règlements », ou « Aucune banque reliée » s'il n'y a rien), par la même règle | le calcul à part de la case, qui ne lisait que la banque, la condition écrite dans la page du comptable, et le second compte des lignes à justifier : une seule règle (`pointSansBanque`), un seul compte (`pointDuReleve`) | `src/lib/pour-mon-comptable.ts`, `src/server/repositories/pour-mon-comptable.ts`, `src/app/termines/page.tsx` |
| Tes factures de Ma TVA visibles au relevé (ta plainte) | **Codé** : sans banque, ton relevé (le mois, l'année, l'assistant) se remplit de tes tickets qu'aucune ligne ne paie et de tes règlements qu'aucune ne remet ; avec une banque reliée, ses lignes seules | les trois lectures qui ne voyaient que la banque, remplacées par une (`releveDesJours`) | `src/server/repositories/pour-mon-comptable.ts` |
| Elle valide ou rejette un ticket | **Codé** : un verdict vise une ligne ou un ticket, jamais les deux (0246) ; un ticket rejeté se complète et revient « corrigé » | le recompte à part de « Mes dossiers », qui ne voyait que la banque | `src/server/repositories/verification-comptable.ts`, `drizzle/0246_verdict_sur_un_ticket.sql` |
| Un ticket entré seul porte son nom chez elle | **Corrigé (seconde revue)** : sa vérification, son attestation et ses cartes le nommaient « Paiement non dit », comme tous les tickets non dits ; il s'appelle « Ticket Cedeo », par la même règle partout (`titreDeLEntree`), et sa carte nomme son fournisseur | le titre recomposé dans Mes dossiers et les deux pages qui prenaient le libellé tel quel | `src/lib/pour-mon-comptable.ts` |
| Les trois migrations sur une base qui a déjà des achats et des verdicts | **Éprouvées** : 11 cas, deux entreprises sous FORCE RLS. L'épreuve a trouvé que 0246 et 0250 cherchaient leurs contraintes dans toute la base, et en auraient sauté une qu'une autre table du même nom avait déjà ; elles la cherchent sur leur table, comme 0237 et 0238 | rien : la garde est restée, bornée | `scripts/test-migration-0245-0246-0250-base-habitee.ts` |
| Un achat en espèces plus gros que la caisse (ta réponse « 1 ok ») | **Corrigé** : il prend à la caisse ce qu'elle tient ce jour-là, le reste est un apport (108 en entreprise individuelle, 4551 en société), écrit en opérations diverses (« Apport personnel, Quincaillerie ») et lettré avec la facture. L'arrêt et « Voir le dossier » ne sont plus refusés pour lui. Un dépôt à la banque plus gros que la caisse reste refusé | `jourOuLaCaisseManque`, « ou l'achat » dans le refus, et la caisse d'avant comptée comme une somme : une marche de la caisse, refaite dossier par dossier (`marcheDeLaCaisse`, `caisseAvant`) | `src/lib/dossier-du-comptable.ts`, `src/lib/fec-import.ts`, `src/server/dossier-comptable.ts` |
| Les six sélections noires hors de Ma TVA (ta réponse « 3 non ») ; le 512 (« 4 ok ») | **Gardés** : les six restent ; chèque, virement et carte vont au 512, un autre numéro se pose dans Réglages, Numéros de compte | rien | |

## La demande

> « Ok fais ça, et ce que j'avais demander d'avoir accès en temps réel au dossier comptable autant elle que moi n'ai toujours pas d'actualité car les facture qui sont rentrer au relever de tva je peux les voir nul par sur le dossier comptable ( ma banque n'ai pas relier ) a part si je le ferme »

> « Même si j'ai pas de banque relier le dossier comptable doit pouvoir ce remplir manuellement »

> « Ah mais un ticket scanné ou rempli, enfin ou pris en photo, même si j'ai pas de banque, il faut qu'il arrive. Il faut qu'il rentre dans la TVA déductible. Ou collecté, je sais plus. Collecté, je crois. »

> « Les boutons, je les trouve pas très jolis. Et je veux pas que quand on clique, ça se sélectionne en noir. »

> « 2 oui tu peux remplacer par ça »

> « B mais je veux les bouton en vert pas les tuiles
> 2 non, garde le même aspect qui existe déjà »

> « Fait ce qu'il faut faire mais ne joue pas de batterie »

> « 1 ok
> 2 ok
> 3 non
> 4 ok elle changera si besoin tout est modifiable
>
> On corrige ça d'abord pas de batterie »

Sur « collectée » : un achat porte de la TVA **déductible** (celle que tu récupères) ; la collectée est celle de tes factures. Ma TVA range déjà tes tickets en déductible.

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers de code du lot (src, scripts, drizzle) | `git diff --name-only origin/main...HEAD -- src scripts drizzle \| wc -l` | 47 |
| migrations | `git diff --name-only origin/main...HEAD -- drizzle/` | 3 (0245, 0246, 0250) |
| écrans atteints | `npm run niveau` (la ligne « Écrans atteints ») | 87 |
| modules touchés hors écrans | `git diff --name-only origin/main...HEAD -- src \| grep -v "\.tsx$\|/page\.ts\|route\.ts"` | 20 |
| suites qui lisent un module touché (hors schéma) | `m=$(git diff --name-only origin/main...HEAD -- src \| grep -v "\.tsx$\|/page\.ts\|route\.ts\|db/schema" \| sed -E "s#^src/##; s#\.ts$##" \| paste -sd"\|"); grep -lE "src/($m)(\.ts)?\"" scripts/test-*.ts` | 37 (35 base, 2 navigateur) |
| suites navigateur des écrans touchés | `ls scripts/test-*-e2e.ts \| xargs grep -l "termines/comptable\|/comptable/\|termines/tva"` | 27 |
| lecteurs de la règle des achats | `grep -rln 'achats-par-la-piece"' src \| grep -v 'src/lib/achats-par-la-piece.ts$'` | 5 (le fichier lui-même exclu : sans ce filtre, 6) |
| lecteurs de la lecture unique du dossier | `git grep -n -E '\b(lireLeDossier\|lireLesEntreesDuDossier)\(' -- src \| grep -v 'function '` | 5 |
| lecteurs du relevé | `git grep -n -E '\b(releveDuDossier\|releveDesJours)\(' -- src \| grep -v 'function '` | 4 |
| lecteurs qui ne lisent que la banque | `git grep -n -E '\b(lignesDuDossier\|lignesDuReleve\|lireLesLignesDuDossier\|lireLesLignes)\(' -- src \| grep -v 'function '` | 10 |
| appelants de la composition | `git grep -n 'composerLeDossier(' -- src \| grep -v 'function composerLeDossier'` | 3 |
| sélections pleines en noir restantes | `git grep -n -E '(background\|backgroundColor): [a-zA-Z.]+ \? colors\.ink\b\|\? \{ ?backgroundColor: colors\.ink\b' -- src` | 6 : quatre à l'arrosage (`ChoixDuTuyau.tsx:36`, `FeuillePiece.tsx:132`, `Nourrice3D.tsx:208`, `Robinet3D.tsx:133`), `FeuilleRefus.tsx:129`, `NumerosDeCompte.tsx:270`. La première commande ne voyait que la première forme : 1 |
| épreuves des migrations du lot sur une base habitée | `ls scripts/test-migration-024*-base-habitee.ts` | 1 (0245, 0246 et 0250) |
| suites navigateur qui posent des dossiers de l'ancienne règle | `git grep -ln 'INSERT INTO dossiers_comptables' -- scripts` | 6 |
| fichiers touchés par l'apport | `git diff --name-only aef202f8b..HEAD \| wc -l` | 20 : 5 de code (`src`), 5 suites, 2 sous `appli` (l'exemple de l'aperçu, les questions à ta comptable), 8 de mémoire (avec les deux pages) |
| appels de la marche de la caisse | `git grep -n "marcheDeLaCaisse(" -- src \| grep -v "export function"` | 3 : la caisse d'avant (deux, `dossier-comptable.ts:181` et `:184`), le dossier (`:359`) |
| lectures de `sansLigne` (la part d'apport) | `git grep -n -E "\bsansLigne\b" -- src \| grep -v "sansLigneVide\|const sansLigne = \|sansLigne\.has\|ticketsSeuls(sansLigne"` | 8 : le type, le FEC (2), l'Excel, le PDF, la composition (3) |
| objets des comptes du dossier (le compte de l'apport ajouté) | `git grep -n -E 'aClasser: ("\|compte\()' -- src scripts appli` | 7 : la composition, quatre suites, la planche de l'aperçu, et `JOURNAL_DU_COMPTE`, qui n'en est pas un |
| lectures du refus de la caisse | `git grep -n "refusDeLaCaisse(" -- src \| grep -v "export function"` | 1 (`dossier-comptable.ts:364`) |
| les tris de la caisse (le même défaut ailleurs) | `git grep -n -E 'paiement === "caisse"\|=== "especesDeposees"' -- src` | 5, tous dans la marche ou le FEC |
| suites qui lisent un module touché par l'apport | les suites qui importent `dossier-du-comptable`, `fec-import`, `excel-du-dossier`, `ventes-du-dossier` ou `server/dossier-comptable`, plus celles qui importent un des 16 fichiers de `src` qui les importent (`grep -rlE '(dossier-du-comptable\|fec-import\|excel-du-dossier\|ventes-du-dossier\|/dossier-comptable)"' src`), sans les navigateur | 43 |
| phrases qui disent encore « la caisse sous zéro refuse » | `grep -rln "caisse passerait sous zéro\|refuse d'arrêter un dossier dont la caisse" appli docs` | 3 : la planche des questions à ta comptable, corrigée ; `docs/coins-du-ticket-et-fec` (md et page), compte rendu daté du 29 novembre, juste pour un dépôt, gardé |
| « Tout est justifié » écrit dans le code | `git grep -n "Tout est justifié" -- src` | 7 : la case de Terminés passe désormais par la règle (`pour-mon-comptable.ts:425`) ; les autres disent un contrôle fait (la banque relue par le Check up, l'attestation signée) ou sont des commentaires |

**Les dix lecteurs qui ne lisent que la banque, un par un** (lus dans le code) : l'écran Banque des réglages (`reglages/banque/page.tsx:280`), les dépôts d'espèces de la caisse (`dossier-comptable.ts:163`), les numéros de pièce des lignes d'avant (`:266`, les tickets d'avant y sont comptés à part), `lignesDuReleve` et `lignesDuDossier` eux-mêmes (`pour-mon-comptable.ts:175`, `:180`), la lecture du dossier et du relevé qui les assemble (`:374`, `:417`, `:446`), le check-up qui relie une ligne à un ticket (`:778`) et la pièce d'une ligne lue par son identifiant (`:817`). Chacun parle d'une ligne de banque par nature. Le onzième de la première revue, la case de Terminés (`termines/page.tsx`), lit désormais le relevé (`etatDuDossier`).

## Les sabotages

Chacun rouge sur le bon test, le fichier rendu ensuite (31, plus deux reprises de S3) :

| | Ce qui était faussé | Fichier |
|---|---|---|
| S1 | les tickets seuls absents du dossier | `dossier-comptable.ts` |
| S2 | les numéros de pièce sans les tickets rangés | `dossier-comptable.ts` |
| S3, bis, ter | la caisse sans les achats d'avant, puis d'avant le premier dossier | `dossier-comptable.ts` |
| S4 | un ticket en espèces reliable à une ligne | `pour-mon-comptable.ts` |
| S5 | un ticket rangé effaçable | `achats-tva.ts` |
| S6 | un achat déjà payé repayé par sa ligne | `achats-par-la-piece.ts` |
| S7 | l'ancienne règle prise pour la nouvelle | `achats-par-la-piece.ts` |
| S8 | le moyen non lu à la saisie | `termines/tva/actions.ts` |
| S9 | la ligne d'un dossier d'avant la règle ignorée | `achats-par-la-piece.ts` |
| S10 | le repas d'un dossier arrêté complétable | `achats-tva.ts` |
| S11 | les dépenses du PDF recomptées | `dossier-comptable-pdf.ts` |
| S12 | la ligne corrigée non marquée | `achats-tva.ts` |
| S13 | le rejet ne rouvre pas l'achat | `achats-tva.ts` |
| S14 | le verdict d'un ticket vise une ligne | `verification-comptable.ts` |
| S15 | la vérification ne lit que la banque | `verification-comptable.ts` |
| S16 | un ticket rejeté s'efface | `achats-tva.ts` |
| S17 | l'achat écrit par sa ligne vu écrit seul | `achats-par-la-piece.ts` |
| S18 | la banque reliée ignorée au relevé d'un mois | `pour-mon-comptable.ts` |
| S19 | les tickets payés par une ligne comptés au relevé | `pour-mon-comptable.ts` |
| S20 | les règlements remis comptés | `pour-mon-comptable.ts` |
| S21 | un ticket effacé encore ouvrable | `pour-mon-comptable.ts` |
| S22 | la banque reliée ignorée au relevé du dossier | `pour-mon-comptable.ts` |
| S23 | « 0 règlement » dit dans le point (vert d'abord ; rouge après le test pur ajouté) | `src/lib/pour-mon-comptable.ts` |
| S24 | la case de Terminés sans les règlements | `src/server/repositories/pour-mon-comptable.ts` |
| S25 | le point sans banque dit aussi avec une banque | `src/lib/pour-mon-comptable.ts` |
| S26 | le titre d'un ticket seul retombe sur son libellé (`test-dossier-sans-banque-db`) | `src/lib/pour-mon-comptable.ts` |
| S27 | la contrepartie d'un ticket seul vide : sa carte ne nomme plus son fournisseur | `src/server/repositories/pour-mon-comptable.ts` |
| S28 | le même, sur la règle seule (`test-acces-comptable`, 23 sur 24) | `src/lib/pour-mon-comptable.ts` |
| S29 | « carte » posé d'office sur les achats d'avant (1 échec sur 11) | `drizzle/0250_moyen_d_un_achat.sql` |
| S30 | `mouvement_id` resté obligatoire : un verdict sur un ticket n'entre pas (3 échecs) | `drizzle/0246_verdict_sur_un_ticket.sql` |
| S31 | la contrainte cherchée dans toute la base : elle n'est pas posée (4 échecs) | `drizzle/0246_verdict_sur_un_ticket.sql` |
| S32 | l'apport ignoré au FEC (`test-achats-par-la-piece` 2 échecs, `test-dossier-sans-banque-db` 1) | `src/lib/fec-import.ts` |
| S33 | un achat pris en entier à la caisse, sans borne (`test-dossier-trois-fichiers` 1, `test-dossier-sans-banque-db` 2) | `src/lib/dossier-du-comptable.ts` |
| S34 | le même jour, l'achat avant les espèces reçues (`test-dossier-trois-fichiers` 1) | `src/lib/dossier-du-comptable.ts` |
| S35 | la caisse d'avant comptée comme une somme : un achat d'avant le premier dossier la creuse (`test-dossier-sans-banque-db` 1) | `src/server/dossier-comptable.ts` |
| S36 | la part d'apport calculée mais pas donnée au dossier (`test-dossier-sans-banque-db` 1) | `src/server/dossier-comptable.ts` |
| S37 | une seule marche de la caisse sur tout l'historique, dans l'ordre des jours (`test-dossier-sans-banque-db` 1, le cas de la troisième revue) | `src/server/dossier-comptable.ts` |
| S38 | la caisse d'avant sans les achats d'avant le tout premier dossier (`test-dossier-sans-banque-db` 1) | `src/server/dossier-comptable.ts` |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| « Payé par » et la colonne du moyen (0250), sans sélection noire | `git grep -n -E '(background\|backgroundColor): [a-zA-Z.]+ \? colors\.ink\b\|\? \{ ?backgroundColor: colors\.ink\b' -- src` : 6 hors de Ma TVA, hors de la demande (écartés, à toi) | `git grep -n moyenPaiement -- src` : 7 | `test-achats-tva-repo` 16 sur 16, `test-achat-tva` 0 échec, `test-achats-autoliquides-db` 6 sur 6, `test-dossier-sans-banque-db` 31 sur 31 ; l'écran Ma TVA : pas vérifié |
| L'achat entre par sa pièce, la banque ne fait que payer (0245) | `git grep -n 'facturesRecuesLibres' -- src` : 7, les factures de fournisseurs n'entrent encore que par une ligne (à toi, sur une planche) | `grep -rln 'achats-par-la-piece"' src` : 5 ; `git grep -n 'composerLeDossier(' -- src` : 3 | `test-achats-par-la-piece` 16, `test-dossier-comptable-pdf` 26, `test-dossier-trois-fichiers` 30, `test-dossier-deux-mois-db` 16, `test-dossier-simule-db` 19, `test-fec-au-hasard` 0, `test-ecritures-declarees` 0, `test-ticket-en-pdf` 0 échec ; l'aperçu et le PDF à l'écran : pas vérifié |
| Une seule lecture du dossier | `git grep -n -E '\b(lignesDuDossier\|lignesDuReleve\|lireLesLignesDuDossier\|lireLesLignes)\(' -- src \| grep -v 'function '` : 10, chacun une ligne de banque par nature (liste ci-dessus) | `git grep -n -E '\b(lireLeDossier\|lireLesEntreesDuDossier)\(' -- src \| grep -v 'function '` : 5 | `test-pour-mon-comptable-db` 26, `test-acces-comptables-db` 26, `test-verification-comptable-db` 13, `test-dossiers-comptables-db` 23, `test-attestation-comptable-db` 8, `test-retour-comptable-db` 7 ; ses écrans à elle : pas vérifié |
| Le verdict sur un ticket (0246) | `git grep -n -E 'achatId\|mouvementId' -- src/server/repositories/verification-comptable.ts src/server/repositories/acces-comptables.ts src/server/repositories/achats-tva.ts` : 8, chacun lu | les mêmes 8 ; la branche `claude/charming-cori-10kc7n` pose encore ses verdicts sur `mouvement_id` seul | `test-verification-comptable-db` 13, `test-attestation-comptable-db` 8, `test-retour-comptable-db` 7, `test-acces-comptables-db` 26, `test-dossier-sans-banque-db` 32 ; les 6 suites navigateur qui posent des dossiers de l'ancienne règle : pas vérifié |
| Le relevé, une source par situation | `git grep -n -E '\b(lignesDuDossier\|lignesDuReleve\|lireLesLignesDuDossier\|lireLesLignes)\(' -- src \| grep -v 'function '` : 10, lus un par un | `git grep -n -E '\b(releveDuDossier\|releveDesJours)\(' -- src \| grep -v 'function '` : 4 (ton écran, un mois, l'année, l'assistant) | `test-dossier-sans-banque-db` 32, `test-assistant-releve-db` 6, `test-pour-mon-comptable` 65, `test-banque-db` 14, `test-mouvements-bancaires-db` 8 ; les écrans : pas vérifié |
| Ton écran et la case de Terminés (le point qui compte, les mois sans état, « Voir le dossier » sans arrêt, la catégorie d'un ticket non modifiable au relevé) | `git grep -n "Tout est justifié" -- src` : 7, la case de Terminés corrigée (S24, S25) | `git grep -n -E '<(DossierEnCours\|ArretDuDossier\|Releve)\b' -- src/app` : 3 qui comptent (le quatrième est un composant homonyme de `/essai`) ; `git grep -n 'etatDuDossier(' -- src` : 1 | `test-pour-mon-comptable` 65, `test-dossier-sans-banque-db` 32 ; les 27 suites navigateur des écrans touchés : pas vérifié ; les écrans : pas vérifiable ICI sans serveur |
| Le titre d'une entrée (`titreDeLEntree`, `texteDeLaLigne`) et la contrepartie d'un ticket seul (seconde revue) | `git grep -n -E 'l\.libelle \|\| \(?l\.contrepartie' -- src` : 1, la règle elle-même ; 5 avant (sa vérification, son espace, sa rangée Banque, Mes dossiers, la composition du PDF et du FEC) | `git grep -n -E '\b(titreDeLEntree\|titreDeLaPiece\|texteDeLaLigne)\(' -- src \| grep -v 'export function'` : 7 ; la contrepartie d'un ticket seul est lue par sa carte (`a-regarder.ts:61`) | `test-acces-comptable` 24, `test-dossier-sans-banque-db` 33, et les suites base de la liste ; ses écrans : pas vérifié |
| Les gardes de 0246 et 0250 bornées à leur table | `grep -ln "FROM pg_constraint WHERE conname = '[a-z_]*')" drizzle/*.sql` : 13 migrations d'avant non bornées, déjà passées chez toi (une migration passée ne se réécrit pas) | le migrateur suit chaque fichier par son nom seul (`scripts/run-migrations.ts:24`) : rien ne se rejoue | `test-migration-0245-0246-0250-base-habitee` 11 sur 11 |
| L'aide `sansTicket` de la suite navigateur du comptable | `grep -rln 'carte-comptable\|sans ticket\|Aucune banque reliée' scripts/` : 4, les trois autres sont des suites base jouées | `git grep -n 'sansTicket(' -- scripts` : 2 appels dans la même suite | `test-pour-mon-comptable-e2e` : pas vérifié, elle attend la batterie ; `npx tsc --noEmit` : 0 |
| L'apport : la marche de la caisse, sa part au FEC (opérations diverses) et à l'Excel (onglet Comptes) | `git grep -n -E 'paiement === "caisse"\|=== "especesDeposees"' -- src` : 5, tous dans la marche ou le FEC ; `git grep -n jourOuLaCaisseManque` : 0 | `git grep -n -E "\bsansLigne\b" -- src` (filtré, plus haut) : 8 ; `git grep -n 'composerLeDossier(' -- src` : 3 (l'aperçu, le PDF de l'aperçu, l'arrêt) | les 43 suites qui lisent un module touché, **43 sur 43 en code 0** (plus bas) ; l'aperçu et l'arrêt à l'écran : pas vérifié (pas de serveur sans ton accord) ; leur composition, la même fonction, jouée par `test-dossier-sans-banque-db` |
| La caisse d'avant, refaite dossier par dossier (troisième revue) | `git grep -n "arretQuiRange(" -- src/server/dossier-comptable.ts` : 2, le même rangement que chaque dossier a fait de ses règlements et de ses dépôts ; ses achats, par la règle des tickets (`ticketsSeulsDuDossierRange`, que la suite des numéros de pièce lit aussi) | `caisseAvant` : 1 appelant (`composerLeDossier`) | `test-dossier-sans-banque-db` 35 sur 35 ; S37 et S38 rouges |
| Le refus de la caisse, qui ne vise plus qu'un dépôt | `grep -rln "caisse passerait sous zéro\|refuse d'arrêter un dossier dont la caisse" appli docs` : 3 (plus haut) | `git grep -n "refusDeLaCaisse(" -- src` : 1 | `test-dossiers-comptables-db` 23 sur 23 (son message, mot pour mot), `test-dossier-trois-fichiers` 30 sur 30 |

Joué en base montée, après les corrections de la seconde revue : les 35 suites base de la liste des 37, plus l'épreuve des migrations, **36 sur 36 en code 0** ; après la dernière correction (`texteDeLaLigne`), les 12 suites qui lisent la composition ou la règle du titre (`grep -lE 'src/server/dossier-comptable"\|src/lib/pour-mon-comptable"\|src/lib/acces-comptable"' scripts/test-*.ts \| grep -v e2e`), **12 sur 12 en code 0**. `npx tsc --noEmit` : 0 erreur. Les gardes (`test-pas-de-doublon`, `test-pas-de-pansement`, `test-pas-de-code-mort`, `test-couches`, `test-chartes-lisibles`, `test-nom-cause`, `test-aucune-fleche`, `test-chiffre-dans-la-case`, `test-une-seule-recherche`, `test-aucun-tiret`, `test-todo-sans-titre-menteur`, `test-accord`, `verifier-memoire`) : toutes en code 0. `eslint` sur les fichiers du lot : 0 erreur, 1 avertissement d'avant le lot (`<img>`, `Releve.tsx:216`, déjà sur `main`). `garde-tirets` et `garde-doublons` sont des crochets qui lisent un appel d'outil : lancés seuls, ils ne contrôlent rien, et ne sont pas comptés. Pas joué : les 27 suites navigateur, les écrans.

Joué pour l'apport, en base montée, après la correction de la troisième revue : les 43 suites qui lisent un module touché (la commande plus haut), **43 sur 43 en code 0** (`test-dossier-sans-banque-db` 35 sur 35, `test-dossier-trois-fichiers` 30, `test-achats-par-la-piece` 18, `test-dossier-comptable-pdf` 26, `test-dossiers-comptables-db` 23, `test-dossier-deux-mois-db` 16, `test-dossier-simule-db` 19, `test-fec-au-hasard` 1500 dossiers sans écart). `npx tsc --noEmit` : 0. Les gardes `test-pas-de-doublon`, `test-pas-de-code-mort`, `test-couches`, `test-pas-de-pansement`, `test-aucun-tiret`, `test-chiffre-dans-la-case`, `test-todo-sans-titre-menteur`, `verifier-memoire` : code 0. Pas joué : les écrans de l'aperçu et de l'arrêt, les suites navigateur.

## Ce qui a été fait autrement, ou refusé

- **A n'est pas codé** : tu as choisi B.
- **Avec une banque reliée, le relevé reste ses lignes seules.** Y ajouter les tickets en espèces et les règlements doublerait l'argent qui passe par un retrait ou un dépôt. Le dossier (FEC, Excel, PDF), lui, écrit les tickets seuls avec ou sans banque.
- **Le doublon signalé entre `lireLeMoyenDeLAchat` et `lireLeMoyenTouche` est écarté** : les deux passent par la même règle (`estUnMoyenPropose`) ; l'un accepte « rien » (un achat peut ne pas dire comment il a été payé), l'autre l'exige (un règlement de client a toujours un moyen).
- **Les six sélections noires hors de Ma TVA** (quatre à l'arrosage, `FeuilleRefus.tsx:129`, `NumerosDeCompte.tsx:270`) restent noires : ta réponse « 3 non ».
- **Un dépôt à la banque plus gros que la caisse reste refusé** : en faire un apport cacherait des ventes en espèces non notées, et c'est ce que le refus doit montrer. Le refus ne parle plus que du dépôt (« ou l'achat » est parti).
- **Le même jour, la caisse reçoit, puis dépose, puis paie** : un dépôt de la journée passe avant l'achat. L'ordre inverse refuserait le dépôt d'espèces que l'achat a vidées, sans geste pour en sortir ; celui-ci fait de l'achat un apport, que ta comptable voit au FEC.
- **Le PDF ne dit pas encore l'apport** : la ligne de l'achat dit « Payé en espèces » (`paiementEnMots`), vrai, sans la part payée de ta poche, que portent le FEC (« Apport personnel, Quincaillerie ») et l'onglet Comptes de l'Excel. Le dire change ce que tu lis : une planche d'abord, je te la propose avec les quatre.
- **L'apport s'écrit au compte de la catégorie `apport`**, celui qu'une ligne de banque « Apport personnel » emploie déjà (`numeroDuCompte`) : un seul numéro, modifiable dans Numéros de compte, et pas un 108 écrit en dur.
- **« Le ranger sans le joindre » ne demande pas « Payé par »** : écarté. Ce bouton n'existe que devant un écart avec une ligne de banque (`FeuilleAchat.tsx:501-521`) : il y a donc une banque, le ticket entre avec sa dette au fournisseur ouverte, et la ligne qui le paiera la solde. Payé en espèces, c'est le cas de « Payé par » sur un ticket déjà saisi, déjà sur ta liste des planches.
- **L'onglet Banque de l'Excel ne montre pas un ticket payé par carte sans ligne** : voulu. Il recopie le relevé de la banque (« Libellé de la banque », `excel-du-dossier.ts:124-129`) ; la balance (onglet Comptes) suit le FEC, qui l'écrit au 512. L'écart entre les deux est le rapprochement de ta comptable : la question du 512 le jour de l'achat lui est déjà posée.
- **La carte d'un ticket seul rejeté dans Mes dossiers** n'a pas été redessinée : ses gestes sont ceux d'une ligne de banque (`dossiers/page.tsx:102`), et ce qu'il faut à la place (compléter, reprendre la photo, effacer) est un geste à dessiner d'abord. Corrigé sans attendre : elle nomme son fournisseur.

## La revue indépendante

Deux revues : une après les lots 1 et 2 (14 trouvailles), une sur le lot entier (plus bas).

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| Ta demande, phrase par phrase ; `git grep -n supprimerAchatAction -- src` | Un achat en espèces que la caisse ne couvre pas bloque l'arrêt (`dossier-comptable.ts:405`), et rien ne le débloque | Ouvert, à toi : relu `dossier-comptable.ts:338` (le refus) et `git grep -n supprimerAchatAction -- src` (aucun écran ne l'appelle) ; proposé : l'apport du dirigeant. Corrigé le 21 décembre sur ta réponse « 1 ok » (plus haut) |
| Les appelants : `git grep -n -E 'lireLesLignesDuDossier\|lignesDuDossier\('` | Sa vérification, son attestation et « Mes dossiers » ne lisaient que la banque (`verification-comptable.ts:88`) | Corrigé : `verification-comptable.ts:89` lit `lireLesEntreesDuDossier` ; S14, S15 rouges |
| Les appelants : `sed -n 80,100p src/server/repositories/dossiers-comptables.ts` | « Mes dossiers » recomptait à part, banque seule (`dossiers-comptables.ts:89`) | Corrigé : il compte par la vérification (`dossiers-comptables.ts:102`) |
| Les appelants : `grep -n -E 'piecePayee\|sansLigne' src/server/pdf/dossier-comptable-pdf.ts` | Le PDF recomptait en dépense la ligne qui paie un ticket d'avant (`dossier-comptable-pdf.ts:884`) | Corrigé : `estUneDepense` (`dossier-du-comptable.ts:489`), lue par le PDF (`:891`) et l'Excel (`excel-du-dossier.ts:85`) ; S11 rouge |
| Le même défaut ailleurs : `git grep -n 'update(achatsTva)' -- src` | Un repas d'un dossier arrêté se complétait encore (`achats-tva.ts:297`) | Corrigé : `achatFige` (`achats-tva.ts:281`) ; S10 rouge |
| Ta demande : `git grep -n -E 'moyenPaiement\|moyen_paiement' -- src` | « Payé par » ne se pose qu'à la saisie (`FeuilleAchat.tsx:131`) | Ouvert, à toi : relu `git grep -n moyenPaiement -- src` (7, aucune modification après la saisie) ; une planche d'abord |
| Le même défaut ailleurs : `sed -n 355,372p src/server/dossier-comptable.ts` | Les factures de fournisseurs n'entrent que par une ligne de banque | Ouvert, à toi : relu `git grep -n facturesRecuesLibres -- src` (7) ; une planche d'abord |
| Les écrans : `git diff --stat -- src/app/termines/comptable src/server/repositories/acces-comptables.ts` | Ton écran et le sien ne lisaient que la banque | Corrigé : `releveDuDossier` (`pour-mon-comptable.ts:409`), `acces-comptables.ts:435` lit `lireLeDossier` |
| La mémoire : `node scripts/verifier-memoire.mjs` | Ni document, ni CHANGELOG, ni ARCHITECTURE ; `ARCHITECTURE.md:40451` périmé | Corrigé : ce document, `CHANGELOG.md`, `TODO.md`, `ARCHITECTURE.md` §747 et le passage de la lecture des lignes ; `verifier-memoire` vert |
| Ta demande : `sed -n 603,627p src/lib/fiches-mode-emploi/facture.ts` | La fiche du scan ne disait pas « Payé par » | Corrigé : `facture.ts:608` |
| Une liste sans sa commande : `git grep -n -E '\b(ticketDuDossier\|ecritureDuTicket\|ecritureDeLaLigne\|ticketRange)\(' -- src` | La liste des lecteurs de la règle des achats était de mémoire (`achats-par-la-piece.ts:15`) | Corrigé : `achats-par-la-piece.ts:15`, avec `grep -rln 'achats-par-la-piece"' src` (5) |
| Les doublons : `sed -n 36,50p src/lib/acomptes-facture.ts` | Le moyen lu deux fois, le journal d'un paiement recopié, la ligne d'un ticket lue à trois endroits | Deux corrigés : `JOURNAL_DU_COMPTE` repris (`fec-import.ts:278`), `lignesDesTickets` seule (`pour-mon-comptable.ts:444`). Le moyen lu, écarté : `achat-tva.ts:38` et `acomptes-facture.ts:46` passent par `estUnMoyenPropose`, l'un accepte « rien », l'autre l'exige |
| La caisse : `sed -n 171,180p src/server/dossier-comptable.ts` | La caisse oubliait les achats en espèces d'avant le premier dossier | Corrigé : `caisseAvant` (`dossier-comptable.ts:162`) ; S3 ter rouge |
| Le même défaut ailleurs : `git grep -n -E '\? \{ ?backgroundColor: colors\.ink\b' -- src` | Une sélection noire reste à l'arrosage (`ChoixDuTuyau.tsx:36`) | Écarté : hors de ta demande (`CLAUDE.md` §0, invariant 5) ; je te la pose |
| ce qu'elle n'a pas pu vérifier | Les suites ; le compte de chaque moyen ; une ligne rejetée puis reliée ailleurs après l'arrêt | Les 35 suites base jouées, code 0 ; les 27 navigateur : pas vérifié. Le compte de chaque moyen : à ta comptable. La ligne reliée ailleurs : pas éprouvé, écrit dans `TODO.md` |

**La seconde revue, sur le lot entier** (11 trouvailles, chacune relue dans le code) :

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| Les écrans : `git grep -n 'carteDeLaLigne(' -- src` | Un ticket seul rejeté reçoit dans Mes dossiers la carte d'une ligne de banque (`dossiers/page.tsx:102`) : ses gestes ne valent pas pour lui, et elle disait « Paiement non dit » à la place du fournisseur | Le nom corrigé : la contrepartie d'un ticket seul est son fournisseur (`pour-mon-comptable.ts:327`), lue par la carte (`a-regarder.ts:61`) ; S27 rouge. Les gestes : ouvert, à toi, une planche d'abord (Cause ne corrige un ticket qu'en le complétant ou l'effaçant) |
| Le même défaut ailleurs : `git grep -n 'composerLeDossier(' -- src` | Le refus de la caisse ferme aussi « Voir le dossier » (`apercu/page.tsx:31`) | Relu : `dossier-comptable.ts:344` rend le refus, l'aperçu n'affiche que « Pas encore ». Ouvert, à toi, avec le point D'ABORD ; corrigé avec lui (l'apport) |
| Ta demande : `sed -n 495,522p src/app/termines/tva/FeuilleAchat.tsx` | « Le ranger sans le joindre » range un ticket sans « Payé par » | Écarté : relu `FeuilleAchat.tsx:501` (le bouton est dans le bloc `ecart`, qui n'existe que devant une ligne de banque) ; la ligne qui paiera solde le fournisseur (plus haut) |
| Les commentaires : `git grep -n 'Ma TVA' -- 'src/app/termines/comptable/[periode]'` | Deux commentaires disaient que la nature d'un ticket « se change dans Ma TVA » : rien ne la change après la saisie | Corrigé : `[periode]/page.tsx:69`, `Releve.tsx:33` |
| Une liste sans sa commande : `git grep -n -E '(background\|backgroundColor): [a-zA-Z.]+ \? colors\.ink\b' -- src` | La commande des sélections noires ne voyait qu'une forme d'écriture ; il en reste 6, pas 1 | Corrigé : la commande des deux formes, jouée (6 : `ChoixDuTuyau.tsx:36`, `FeuillePiece.tsx:132`, `Nourrice3D.tsx:208`, `Robinet3D.tsx:133`, `FeuilleRefus.tsx:129`, `NumerosDeCompte.tsx:270`) ; les 6 écartés, hors de ta demande, à toi |
| Les inventaires, recomptés : `git diff --name-only origin/main...HEAD -- src scripts drizzle \| wc -l` et `grep -rln 'achats-par-la-piece"' src` | Le nombre de fichiers (43), les lecteurs de la règle (le fichier lui-même compté : 6, et le commentaire de `achats-par-la-piece.ts:17` disait 5 avec la même commande), les lecteurs de la seule banque (11, la case de Terminés partie), des numéros de ligne décalés | Corrigé : 47, la commande filtrée (5) ici et dans `achats-par-la-piece.ts:18`, 10 lecteurs relus un par un avec leurs lignes |
| Les écrans et les suites navigateur : `sed -n 55,62p scripts/test-pour-mon-comptable-e2e.ts` | Aucun écran regardé, 27 suites navigateur pas jouées ; l'aide `sansTicket` ne lisait que « Tout est justifié » pour zéro, et le compte de démonstration n'a pas de banque reliée | L'aide lit la règle (`test-pour-mon-comptable-e2e.ts:55`, §5 bis), pas jouée ; les écrans : pas vérifié, il faut un serveur dans le dossier du lot, et ton accord |
| La mémoire : `grep -n "deux seuls écrivains\|faute de chemin\|lignesDuReleve\|lireLesLignesDuDossier" ARCHITECTURE.md HANDOVER.md` | Quatre passages périmés : les écrivains des lignes de banque, l'effacement d'un ticket « non gardé », l'outil de l'assistant, les lecteurs du comptable | Corrigé : `ARCHITECTURE.md` (trois passages, renvoyés au §747), `HANDOVER.md` (la liste des lecteurs, et une section en tête pour ce lot) |
| Les migrations : `git grep -n -E 'ADD CONSTRAINT\|DROP NOT NULL' -- drizzle/0250_moyen_d_un_achat.sql drizzle/0246_verdict_sur_un_ticket.sql` | Des contraintes posées sur des tables habitées, sans épreuve sur une base habitée (invariant 6) | Écrite : `test-migration-0245-0246-0250-base-habitee.ts`, 11 cas. Elle a trouvé un défaut de plus (les gardes cherchaient dans toute la base), corrigé dans les fichiers jamais passés ; S29, S30, S31 rouges |
| Sa vérification et son attestation : `sed -n 330,340p src/server/repositories/verification-comptable.ts` | Un ticket seul s'y appelait « Paiement non dit », comme tous les tickets non dits | Corrigé à la racine : `titreDeLEntree` (`src/lib/pour-mon-comptable.ts:150`), lu par sa vérification (`verification-comptable.ts:337`), son espace (`comptable/[jeton]/page.tsx:126`) et Mes dossiers (`[periode]/page.tsx:60`) ; S26, S28 rouges |
| Les doublons : `git grep -n 'ligneAJustifier).length' -- src` | Le nombre de lignes à justifier se comptait deux fois (ton écran, la case de Terminés) | Corrigé : `pointDuReleve` (`pour-mon-comptable.ts:433`), lu par les deux (`termines/comptable/page.tsx:154`, `etatDuDossier`). Le même défaut trouvé en vérifiant : le texte d'une ligne recomposé à cinq endroits, désormais `texteDeLaLigne` (`src/lib/pour-mon-comptable.ts:141`) |
| ce qu'elle n'a pas pu vérifier | Le serveur ; les suites navigateur ; le sens de B et de 2 ; l'onglet Banque de l'Excel face au 512 ; la TVA sur les débits | Serveur et suites : pas vérifié, ton accord. B et 2 : relus dans tes réponses (`docs/dossier-sans-banque.md:97`, `CHANGELOG.md`). L'onglet Banque : voulu (plus haut). La TVA d'un achat : ce lot ne change pas quand elle est déductible, Ma TVA la lit comme avant |

**La troisième revue, sur l'apport** (commit `8047f10c2`, 8 trouvailles, chacune relue dans le code) :

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| Le même défaut ailleurs : `sed -n 163,175p src/server/dossier-comptable.ts`, `sed -n 613,635p src/lib/pour-mon-comptable.ts` | La caisse d'avant refaisait une seule marche dans l'ordre des jours, alors que chaque dossier a fait la sienne : un ticket saisi après un arrêt, rangé au dossier suivant (`dansLeDossier`, `pour-mon-comptable.ts:616`), changeait de place. Le FEC pouvait passer sous zéro sans refus, ou un dépôt être refusé à tort | Corrigé à la racine : une marche par dossier rangé, chacun avec ce qu'il a écrit (`caisseAvant`, `dossier-comptable.ts:162`) ; le test rouge d'abord (son scénario, « Atelier Saisi Tard »), vert ensuite ; S37 rouge |
| Ta demande : `grep -n -i apport src/server/pdf/dossier-comptable-pdf.ts` | L'apport n'est dit qu'au FEC et à l'onglet Comptes ; le PDF et l'onglet Achats disent « Payé en espèces » | Ouvert, à toi : relu `achats-par-la-piece.ts:165` ; le dire change ce que tu lis, une planche d'abord (plus haut). Le libellé du FEC nomme désormais l'achat (« Apport personnel, Quincaillerie », `fec-import.ts:290`), au lieu de « Apport, Payé en espèces » |
| La mémoire : `grep -n -i 'apport\|1 ok' docs/lot-dossier-sans-banque.md` | Ce document disait encore l'apport ouvert, sans ta réponse | Corrigé : ce document, relu par `grep -n -i 'apport\|1 ok' docs/lot-dossier-sans-banque.md` (le verdict, la demande, les sabotages, la mesure) |
| Les appelants : `git grep -ln 'src/lib/dossier-du-comptable"\|src/lib/fec-import"\|src/lib/excel-du-dossier"\|src/server/dossier-comptable"\|src/server/repositories/ventes-du-dossier"' -- scripts` (11) | Rien d'écrit sur les suites jouées ni sur `tsc` | Joué et écrit : 43 sur 43, `tsc` 0 (plus haut) |
| Les écrans : `git grep -n 'composerLeDossier(' -- src` | L'aperçu, son PDF et l'arrêt ne sont pas regardés | Pas vérifié ici : il faut un serveur dans le dossier du lot, et ton accord. Leur composition est jouée : `apercu/page.tsx:31` appelle `composerLeDossier`, que `test-dossier-sans-banque-db` compose avec l'apport |
| La mémoire : `grep -n -i apport TODO.md docs/dossier-sans-banque.md` | La confirmation par ta comptable avait disparu ; la planche des questions à ta comptable disait toujours « Cause refuse d'arrêter un dossier dont la caisse passerait sous zéro » | Corrigé : une ligne « à sa comptable, pour information » dans `TODO.md` (l'apport et le 512, ta réponse « elle changera si besoin ») ; la planche dit le dépôt refusé et l'apport (`appli/soignee/questions-au-comptable.html:172`) |
| La mémoire : `grep -n caisseAvant ARCHITECTURE.md` | `ARCHITECTURE.md` §622 disait la caisse d'avant sans les achats | Corrigé : le §622 renvoie à la marche par dossier du §747 (`ARCHITECTURE.md:38891`, relu) |
| La tête de `fec-import.ts` | « Quatre journaux », alors que le fichier écrit aussi les opérations diverses, et la caisse sans l'apport | Corrigé : « Cinq journaux », et l'apport dit avec les espèces (`fec-import.ts:17`, `:33`) |
| ce qu'elle n'a pas pu vérifier | Ses deux scénarios (lus, pas joués) ; `tsc` ; le PDF à l'écran ; une ligne en espèces rejetée puis effacée après l'arrêt | Le premier scénario joué, rouge puis vert ; le second est le même défaut, la même correction. `tsc` : 0. Le PDF : pas vérifié à l'écran. La ligne effacée après l'arrêt : déjà le cas avec la somme d'avant, pas éprouvé, écrit dans `TODO.md` |

## La mesure

- trouvé par la revue : 33 (14 à la première, 11 à la seconde, 8 à la troisième)
- trouvé par le patron après livraison : 1 (le 22 décembre 2026 : un ticket ajouté sans « Payé par » est entré quand même à son dossier, sans qu'il puisse le corriger ; le lot demandait le paiement sans l'exiger ; `docs/lot-ticket-en-double-et-paye-par.md`)

## Ce qui reste ouvert, et qui le tranche

| quoi | qui |
|---|---|
| l'apport au 108 (4551 en société) et le 512 pour chèque, virement et carte : modifiables dans Numéros de compte | ta comptable, pour information |
| « Payé par » sur un ticket déjà saisi ; la catégorie d'un ticket « Autre » sans banque ; les factures de fournisseurs ; les gestes d'un ticket seul rejeté dans Mes dossiers | ~~dessinés, choisis et codés le 21 décembre~~ : `docs/lot-sans-banque-la-suite.md` |
| l'apport dit sur la ligne du PDF | ~~choisi (B) et codé le 21 décembre~~, l'Excel compris : `docs/lot-sans-banque-la-suite.md` |
| les suites navigateur des écrans touchés (30 depuis la suite) : le compte de démonstration n'a pas de banque reliée, les lignes que posent les suites se lisent donc sans banque ; une aide corrigée sans être jouée | la batterie unique le dira ; les écrans ont été regardés le 21 décembre (`docs/lot-sans-banque-la-suite.md`) |
| la batterie, puis `main` | ton « oui » |
