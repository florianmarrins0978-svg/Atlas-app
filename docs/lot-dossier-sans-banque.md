# Le dossier comptable se remplit sans banque

21 décembre 2026. Ta règle du 20 décembre et ton choix B du 21, codés. Niveau 3 :
pas de batterie, à ta demande ; rien n'est sur `main`.

## Le verdict

| | Verdict | Ce que la correction a supprimé | Fichier |
|---|---|---|---|
| Un ticket scanné, photographié ou tapé, sans banque | **Entre au dossier de sa date** : FEC (journal des achats), Excel, PDF, et chez ta comptable. Avant, un achat n'entrait que par la ligne de banque que son ticket justifiait : sans banque, aucun | le chemin unique « ligne de banque, puis son ticket » : la composition lit désormais la lecture du dossier | `src/lib/achats-par-la-piece.ts`, `src/server/dossier-comptable.ts` |
| « Payé par » (B) | **Codé** : quatre boutons verts deux par deux sous « Total payé » ; chèque, virement, carte au 512, espèces au 530, rien s'il n'est pas dit (la dette au fournisseur reste ouverte) | rien n'avait à partir : aucun achat ne savait comment il était payé (migration 0244, colonne vide d'abord) | `src/app/termines/tva/FeuilleAchat.tsx`, `drizzle/0244_moyen_d_un_achat.sql` |
| Aucune sélection en noir sur la feuille d'un achat | **Codé** : la nature et le taux d'une autoliquidation prennent le même bouton vert | les deux styles noirs de la feuille | `src/app/termines/tva/FeuilleAchat.tsx` |
| Un achat jamais écrit deux fois | **Tenu** : le ticket s'écrit une fois, dans le dossier de sa date ; une ligne arrivée après solde le fournisseur, ou n'écrit rien si « Payé par » l'a déjà payé | le second chemin par lequel une ligne écrivait la charge d'un ticket déjà rangé | `src/lib/achats-par-la-piece.ts` |
| Les dossiers déjà arrêtés | **Gardent leur règle** (0245 : vide, l'ancienne) ; un ticket qu'ils n'ont pas écrit entre au premier dossier de la nouvelle | | `drizzle/0245_achats_par_la_piece.sql` |
| Voir le dossier en temps réel, toi et elle | **Codé** : ton écran sans banque montre le dossier en cours, compte ses pièces (« 3 achats, 2 règlements ») au lieu de « Tout est justifié », et « Voir le dossier » s'ouvre sans l'arrêter. Chez elle, Achats et frais lit les tickets, Ventes ajoute les factures d'avant payées pendant le dossier avec leur jour | le bloc « Aucune banque reliée » qui remplaçait le dossier en cours | `src/app/termines/comptable/DossierEnCours.tsx`, `src/server/repositories/acces-comptables.ts` |
| La case « Pour mon comptable » de Terminés | **Corrigée, le même défaut que le point** : sans banque, elle disait toujours « Tout est justifié » ; elle dit désormais ce que dit le point de ton écran (« 3 achats, 2 règlements », ou « Aucune banque reliée » s'il n'y a rien), par la même règle | le calcul à part de la case, qui ne lisait que la banque, et la condition écrite dans la page du comptable : une seule règle (`pointSansBanque`) | `src/lib/pour-mon-comptable.ts`, `src/app/termines/page.tsx` |
| Tes factures de Ma TVA visibles au relevé (ta plainte) | **Codé** : sans banque, ton relevé (le mois, l'année, l'assistant) se remplit de tes tickets qu'aucune ligne ne paie et de tes règlements qu'aucune ne remet ; avec une banque reliée, ses lignes seules | les trois lectures qui ne voyaient que la banque, remplacées par une (`releveDesJours`) | `src/server/repositories/pour-mon-comptable.ts` |
| Elle valide ou rejette un ticket | **Codé** : un verdict vise une ligne ou un ticket, jamais les deux (0246) ; un ticket rejeté se complète et revient « corrigé » | le recompte à part de « Mes dossiers », qui ne voyait que la banque | `src/server/repositories/verification-comptable.ts`, `drizzle/0246_verdict_sur_un_ticket.sql` |

## La demande

> « Ok fais ça, et ce que j'avais demander d'avoir accès en temps réel au dossier comptable autant elle que moi n'ai toujours pas d'actualité car les facture qui sont rentrer au relever de tva je peux les voir nul par sur le dossier comptable ( ma banque n'ai pas relier ) a part si je le ferme »

> « Même si j'ai pas de banque relier le dossier comptable doit pouvoir ce remplir manuellement »

> « Ah mais un ticket scanné ou rempli, enfin ou pris en photo, même si j'ai pas de banque, il faut qu'il arrive. Il faut qu'il rentre dans la TVA déductible. Ou collecté, je sais plus. Collecté, je crois. »

> « Les boutons, je les trouve pas très jolis. Et je veux pas que quand on clique, ça se sélectionne en noir. »

> « 2 oui tu peux remplacer par ça »

> « B mais je veux les bouton en vert pas les tuiles
> 2 non, garde le même aspect qui existe déjà »

> « Fait ce qu'il faut faire mais ne joue pas de batterie »

Sur « collectée » : un achat porte de la TVA **déductible** (celle que tu récupères) ; la collectée est celle de tes factures. Ma TVA range déjà tes tickets en déductible.

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers de code du lot (src, scripts, drizzle) | `git diff --name-only origin/main...HEAD -- src scripts drizzle \| wc -l` | 43 |
| migrations | `git diff --name-only origin/main...HEAD -- drizzle/` | 3 (0244, 0245, 0246) |
| écrans atteints | `npm run niveau` (la ligne « Écrans atteints ») | 87 |
| modules touchés hors écrans | `git diff --name-only origin/main...HEAD -- src \| grep -v "\.tsx$\|/page\.ts\|route\.ts"` | 20 |
| suites qui lisent un module touché (hors schéma) | `m=$(git diff --name-only origin/main...HEAD -- src \| grep -v "\.tsx$\|/page\.ts\|route\.ts\|db/schema" \| sed -E "s#^src/##; s#\.ts$##" \| paste -sd"\|"); grep -lE "src/($m)(\.ts)?\"" scripts/test-*.ts` | 37 (35 base, 2 navigateur) |
| suites navigateur des écrans touchés | `ls scripts/test-*-e2e.ts \| xargs grep -l "termines/comptable\|/comptable/\|termines/tva"` | 27 |
| lecteurs de la règle des achats | `grep -rln 'achats-par-la-piece"' src` | 5 |
| lecteurs de la lecture unique du dossier | `git grep -n -E '\b(lireLeDossier\|lireLesEntreesDuDossier)\(' -- src \| grep -v 'function '` | 5 |
| lecteurs du relevé | `git grep -n -E '\b(releveDuDossier\|releveDesJours)\(' -- src \| grep -v 'function '` | 4 |
| lecteurs qui ne lisent que la banque | `git grep -n -E '\b(lignesDuDossier\|lignesDuReleve\|lireLesLignesDuDossier\|lireLesLignes)\(' -- src \| grep -v 'function '` | 11 |
| appelants de la composition | `git grep -n 'composerLeDossier(' -- src \| grep -v 'function composerLeDossier'` | 3 |
| sélections pleines en noir restantes | `git grep -n -E '\? \{ ?backgroundColor: colors\.ink\b' -- src` | 1 (`ChoixDuTuyau.tsx`, l'arrosage) |
| suites navigateur qui posent des dossiers de l'ancienne règle | `git grep -ln 'INSERT INTO dossiers_comptables' -- scripts` | 6 |
| « Tout est justifié » écrit dans le code | `git grep -n "Tout est justifié" -- src` | 7 : la case de Terminés passe désormais par la règle (`pour-mon-comptable.ts:425`) ; les autres disent un contrôle fait (la banque relue par le Check up, l'attestation signée) ou sont des commentaires |

**Les onze lecteurs qui ne lisent que la banque, un par un** (lus dans le code) : l'écran Banque des réglages (`reglages/banque/page.tsx:280`), les lignes à justifier de Terminés (`termines/page.tsx:103`, un ticket seul n'a rien à justifier), les dépôts d'espèces de la caisse (`dossier-comptable.ts:163`), les numéros de pièce des lignes d'avant (`:266`, les tickets d'avant y sont comptés à part), `lignesDuReleve` et `lignesDuDossier` eux-mêmes, la lecture du dossier et du relevé qui les assemble (`pour-mon-comptable.ts:371`, `:411`, `:425`), le check-up qui relie une ligne à un ticket (`:757`) et une ligne lue par son identifiant (`:796`). Chacun parle d'une ligne de banque par nature.

## Les sabotages

Chacun rouge sur le bon test, le fichier rendu ensuite (25, plus deux reprises de S3) :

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

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| « Payé par » et la colonne du moyen (0244), sans sélection noire | `git grep -n -E '\? \{ ?backgroundColor: colors\.ink\b' -- src` : 1, l'arrosage, hors de la demande (écarté, à toi) | `git grep -n moyenPaiement -- src` : 7 | `test-achats-tva-repo` 16 sur 16, `test-achat-tva` 0 échec, `test-achats-autoliquides-db` 6 sur 6, `test-dossier-sans-banque-db` 31 sur 31 ; l'écran Ma TVA : pas vérifié |
| L'achat entre par sa pièce, la banque ne fait que payer (0245) | `git grep -n 'facturesRecuesLibres' -- src` : 7, les factures de fournisseurs n'entrent encore que par une ligne (à toi, sur une planche) | `grep -rln 'achats-par-la-piece"' src` : 5 ; `git grep -n 'composerLeDossier(' -- src` : 3 | `test-achats-par-la-piece` 16, `test-dossier-comptable-pdf` 26, `test-dossier-trois-fichiers` 30, `test-dossier-deux-mois-db` 16, `test-dossier-simule-db` 19, `test-fec-au-hasard` 0, `test-ecritures-declarees` 0, `test-ticket-en-pdf` 0 échec ; l'aperçu et le PDF à l'écran : pas vérifié |
| Une seule lecture du dossier | `git grep -n -E '\b(lignesDuDossier\|lignesDuReleve\|lireLesLignesDuDossier\|lireLesLignes)\(' -- src \| grep -v 'function '` : 11, chacun une ligne de banque par nature (liste ci-dessus) | `git grep -n -E '\b(lireLeDossier\|lireLesEntreesDuDossier)\(' -- src \| grep -v 'function '` : 5 | `test-pour-mon-comptable-db` 26, `test-acces-comptables-db` 26, `test-verification-comptable-db` 13, `test-dossiers-comptables-db` 23, `test-attestation-comptable-db` 8, `test-retour-comptable-db` 7 ; ses écrans à elle : pas vérifié |
| Le verdict sur un ticket (0246) | `git grep -n -E 'achatId\|mouvementId' -- src/server/repositories/verification-comptable.ts src/server/repositories/acces-comptables.ts src/server/repositories/achats-tva.ts` : 8, chacun lu | les mêmes 8 ; la branche `claude/charming-cori-10kc7n` pose encore ses verdicts sur `mouvement_id` seul | `test-verification-comptable-db` 13, `test-attestation-comptable-db` 8, `test-retour-comptable-db` 7, `test-acces-comptables-db` 26, `test-dossier-sans-banque-db` 32 ; les 6 suites navigateur qui posent des dossiers de l'ancienne règle : pas vérifié |
| Le relevé, une source par situation | `git grep -n -E '\b(lignesDuDossier\|lignesDuReleve\|lireLesLignesDuDossier\|lireLesLignes)\(' -- src \| grep -v 'function '` : 11, lus un par un | `git grep -n -E '\b(releveDuDossier\|releveDesJours)\(' -- src \| grep -v 'function '` : 4 (ton écran, un mois, l'année, l'assistant) | `test-dossier-sans-banque-db` 32, `test-assistant-releve-db` 6, `test-pour-mon-comptable` 65, `test-banque-db` 14, `test-mouvements-bancaires-db` 8 ; les écrans : pas vérifié |
| Ton écran et la case de Terminés (le point qui compte, les mois sans état, « Voir le dossier » sans arrêt, la catégorie d'un ticket non modifiable au relevé) | `git grep -n "Tout est justifié" -- src` : 7, la case de Terminés corrigée (S24, S25) | `git grep -n -E '<(DossierEnCours\|ArretDuDossier\|Releve)\b' -- src/app` : 3 qui comptent (le quatrième est un composant homonyme de `/essai`) ; `git grep -n 'etatDuDossier(' -- src` : 1 | `test-pour-mon-comptable` 65, `test-dossier-sans-banque-db` 32 ; les 27 suites navigateur des écrans touchés : pas vérifié ; les écrans : pas vérifiable ICI sans serveur |

Joué en base montée après la fusion de `main` : les 35 suites base de la liste des 37, toutes en code 0. `npx tsc --noEmit` : 0 erreur. Les gardes : `test-pas-de-doublon`, `test-pas-de-pansement`, `test-pas-de-code-mort`, `test-couches`, `test-chartes-lisibles`, `test-nom-cause`, `test-aucune-fleche`, `test-chiffre-dans-la-case`, `test-une-seule-recherche`, `test-aucun-tiret`, `test-todo-sans-titre-menteur`, `verifier-memoire` : verts ; `eslint` sur les fichiers de la case : 0. `garde-tirets` et `garde-doublons` sont des crochets qui lisent un appel d'outil : lancés seuls, ils ne contrôlent rien, et ne sont pas comptés.

## Ce qui a été fait autrement, ou refusé

- **A n'est pas codé** : tu as choisi B.
- **Avec une banque reliée, le relevé reste ses lignes seules.** Y ajouter les tickets en espèces et les règlements doublerait l'argent qui passe par un retrait ou un dépôt. Le dossier (FEC, Excel, PDF), lui, écrit les tickets seuls avec ou sans banque.
- **Le doublon signalé entre `lireLeMoyenDeLAchat` et `lireLeMoyenTouche` est écarté** : les deux passent par la même règle (`estUnMoyenPropose`) ; l'un accepte « rien » (un achat peut ne pas dire comment il a été payé), l'autre l'exige (un règlement de client a toujours un moyen).
- **La sélection noire de l'arrosage** (`ChoixDuTuyau.tsx:36`) n'est pas touchée : hors de la demande (`CLAUDE.md` §0, invariant 5). Je te demande si tu la veux verte aussi.

## La revue indépendante

Deux revues : une après les lots 1 et 2 (14 trouvailles), une sur le lot entier (plus bas).

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| Ta demande, phrase par phrase ; `git grep -n supprimerAchatAction -- src` | Un achat en espèces que la caisse ne couvre pas bloque l'arrêt (`dossier-comptable.ts:405`), et rien ne le débloque | Ouvert, à toi : relu `dossier-comptable.ts:338` (le refus) et `git grep -n supprimerAchatAction -- src` (aucun écran ne l'appelle) ; proposé : l'apport du dirigeant (`TODO.md`) |
| Les appelants : `git grep -n -E 'lireLesLignesDuDossier\|lignesDuDossier\('` | Sa vérification, son attestation et « Mes dossiers » ne lisaient que la banque (`verification-comptable.ts:88`) | Corrigé : `verification-comptable.ts:89` lit `lireLesEntreesDuDossier` ; S14, S15 rouges |
| Les appelants : `sed -n 80,100p src/server/repositories/dossiers-comptables.ts` | « Mes dossiers » recomptait à part, banque seule (`dossiers-comptables.ts:89`) | Corrigé : il compte par la vérification (`dossiers-comptables.ts:102`) |
| Les appelants : `grep -n -E 'piecePayee\|sansLigne' src/server/pdf/dossier-comptable-pdf.ts` | Le PDF recomptait en dépense la ligne qui paie un ticket d'avant (`dossier-comptable-pdf.ts:884`) | Corrigé : `estUneDepense` (`dossier-du-comptable.ts:489`), lue par le PDF (`:891`) et l'Excel (`excel-du-dossier.ts:85`) ; S11 rouge |
| Le même défaut ailleurs : `git grep -n 'update(achatsTva)' -- src` | Un repas d'un dossier arrêté se complétait encore (`achats-tva.ts:297`) | Corrigé : `achatFige` (`achats-tva.ts:281`) ; S10 rouge |
| Ta demande : `git grep -n -E 'moyenPaiement\|moyen_paiement' -- src` | « Payé par » ne se pose qu'à la saisie (`FeuilleAchat.tsx:131`) | Ouvert, à toi : relu `git grep -n moyenPaiement -- src` (7, aucune modification après la saisie) ; une planche d'abord |
| Le même défaut ailleurs : `sed -n 355,372p src/server/dossier-comptable.ts` | Les factures de fournisseurs n'entrent que par une ligne de banque | Ouvert, à toi : relu `git grep -n facturesRecuesLibres -- src` (7) ; une planche d'abord |
| Les écrans : `git diff --stat -- src/app/termines/comptable src/server/repositories/acces-comptables.ts` | Ton écran et le sien ne lisaient que la banque | Corrigé : `releveDuDossier` (`pour-mon-comptable.ts:409`), `acces-comptables.ts:435` lit `lireLeDossier` |
| La mémoire : `node scripts/verifier-memoire.mjs` | Ni document, ni CHANGELOG, ni ARCHITECTURE ; `ARCHITECTURE.md:40451` périmé | Corrigé : ce document, `CHANGELOG.md`, `TODO.md`, `ARCHITECTURE.md` §743 et le passage de la lecture des lignes ; `verifier-memoire` vert |
| Ta demande : `sed -n 603,627p src/lib/fiches-mode-emploi/facture.ts` | La fiche du scan ne disait pas « Payé par » | Corrigé : `facture.ts:608` |
| Une liste sans sa commande : `git grep -n -E '\b(ticketDuDossier\|ecritureDuTicket\|ecritureDeLaLigne\|ticketRange)\(' -- src` | La liste des lecteurs de la règle des achats était de mémoire (`achats-par-la-piece.ts:15`) | Corrigé : `achats-par-la-piece.ts:15`, avec `grep -rln 'achats-par-la-piece"' src` (5) |
| Les doublons : `sed -n 36,50p src/lib/acomptes-facture.ts` | Le moyen lu deux fois, le journal d'un paiement recopié, la ligne d'un ticket lue à trois endroits | Deux corrigés : `JOURNAL_DU_COMPTE` repris (`fec-import.ts:278`), `lignesDesTickets` seule (`pour-mon-comptable.ts:444`). Le moyen lu, écarté : `achat-tva.ts:38` et `acomptes-facture.ts:46` passent par `estUnMoyenPropose`, l'un accepte « rien », l'autre l'exige |
| La caisse : `sed -n 171,180p src/server/dossier-comptable.ts` | La caisse oubliait les achats en espèces d'avant le premier dossier | Corrigé : `caisseAvant` (`dossier-comptable.ts:162`) ; S3 ter rouge |
| Le même défaut ailleurs : `git grep -n -E '\? \{ ?backgroundColor: colors\.ink\b' -- src` | Une sélection noire reste à l'arrosage (`ChoixDuTuyau.tsx:36`) | Écarté : hors de ta demande (`CLAUDE.md` §0, invariant 5) ; je te la pose |
| ce qu'elle n'a pas pu vérifier | Les suites ; le compte de chaque moyen ; une ligne rejetée puis reliée ailleurs après l'arrêt | Les 35 suites base jouées, code 0 ; les 27 navigateur : pas vérifié. Le compte de chaque moyen : à ta comptable. La ligne reliée ailleurs : pas éprouvé, écrit dans `TODO.md` |

## La mesure

- trouvé par la revue : 14
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert, et qui le tranche

| quoi | qui |
|---|---|
| un achat payé en espèces que la caisse ne couvre pas bloque l'arrêt ; proposé : l'apport du dirigeant (108 en entreprise individuelle, 455 en société) | toi, puis ta comptable |
| chèque, virement et carte au 512 le jour de l'achat (le débit d'une carte peut tomber plus tard) | ta comptable |
| « Payé par » sur un ticket déjà saisi ; la catégorie d'un ticket « Autre » sans banque ; les factures de fournisseurs | toi, sur une planche |
| la sélection noire de l'arrosage | toi |
| les 27 suites navigateur : le compte de démonstration a des lignes de banque sans liaison (une banque déliée) ; ses tickets non reliés entrent désormais au relevé et au dossier, et une suite du comptable qui compte des lignes peut changer de nombre | la batterie le dira |
| la batterie, puis `main` | ton « oui » |
