# Le dossier dit la méthode des taux : sa réponse « A » (27 décembre 2026)

## La demande

> À

Sa réponse à la planche `appli/soignee/dossier-dit-la-methode.html`, qui lui
demandait « A ou B ? » : A, une phrase en tête du registre des ventes, sous
celle qui dit quand la TVA est due. La planche disait aussi quand elle
s'écrit : seulement si un acompte ou un règlement du dossier a payé d'abord le
taux le plus haut ; à proportion, le dossier ne change pas.

Codé sur la branche de la méthode des taux (`claude/eager-thompson-3pcx0j`),
qui attend toujours son « go » pour sa batterie et `main`.

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| la phrase, en tête du registre, sous celle de la TVA | **fait** | `src/server/pdf/dossier-comptable-pdf.ts`, la ligne de `lignesDuMot` dans `registre` ; lue dans le PDF que l'aperçu charge (`scripts/test-methode-des-taux-e2e.ts`, « l'aperçu du dossier ») et dans celui que range `composerLeDossier` (`scripts/test-methode-des-taux-db.ts`, « Le registre des ventes dit la méthode ») |
| aux encaissements : « Un acompte ou un règlement paie d'abord la part au taux le plus haut, puis la suivante. » | **fait** | `phraseDeLaMethode`, `src/lib/dossier-du-comptable.ts` |
| aux débits : « Un acompte paie d'abord la part au taux le plus haut, puis la suivante. » | **fait autrement** | même fonction ; la raison plus bas |
| seulement quand une pièce du registre a payé ainsi | **fait** | chaque règlement porte `dAbordLePlusHaut` (`ReglementDeFacture`), que donne la règle de l'écran TVA (`partsDesReglements`, par `partageParReglement`) ; chaque facture d'acompte porte celui de son acompte (`lireLesFacturesDAcompte`, `src/server/repositories/factures-d-acompte.ts`) |
| une facture d'acompte faite dans le mois, son acompte reçu le mois d'avant | **fait** | le registre l'imprime : la phrase la compte (trouvaille 1 de la revue) |
| à proportion, à un seul taux, payée seule d'un coup, en franchise : rien | **fait** | un cas pur par branche (`scripts/test-methode-des-taux.ts`), un cas de base pour la proportion, les débits et la facture payée d'un coup |
| l'image publiée sur la planche | **identique** | la planche se recompose depuis le vrai code : A vient de `phraseDeLaMethode` (sur la facture d'acompte de son registre) et de `composerDossierComptable`, sans retouche ; `cmp` de la page recomposée contre la publiée : identique |

## Ce que la correction a supprimé

- La retouche de A dans la copie du code du PDF
  (`appli/scripts/dossier-dit-la-methode/exemple.ts`) : A se compose par le
  vrai code. B, qu'il n'a pas choisi, garde la sienne : une maquette écartée
  reste (`CLAUDE.md` § 3 bis).
- Le second calcul de « ce règlement a payé d'abord le taux le plus haut »
  qu'avait la première version de la phrase (`partageDAbordLePlusHaut`, qui
  recomptait les taux de la facture) : la phrase lit ce que la règle de
  l'écran TVA a partagé.
- La seconde lecture de la TVA figée des acomptes
  (`lireLesAcomptesDAbordLePlusHaut`, `src/server/repositories/paiements-facture.ts`) :
  leur méthode passe avec ce que les lectures existantes lisaient déjà ;
  `git diff HEAD -- src/server/repositories/paiements-facture.ts` est vide.
- `tvaDueParReglement` devient `partageParReglement` : le même appel à
  `partsDesReglements` rend la TVA due et le partage, une fois.

## Ce qui a été fait autrement, et pourquoi

| Ce qui était attendu | Ce qui a été fait | Pourquoi |
|---|---|---|
| la même phrase dans les deux régimes, comme sur la planche | aux débits, « Un acompte paie… », sans « ou un règlement » | aux débits, la TVA d'une facture est due à son émission ; un règlement n'en partage rien. La phrase des encaissements y dirait une chose fausse. Il ne l'a pas vue : la réponse le lui dit |
| la phrase quand un règlement « a payé d'abord le taux le plus haut » | pas pour une facture payée seule d'un coup | elle en paie chaque part, comme à proportion : rien n'y est payé « d'abord ». Un acompte, lui, ne paie qu'une partie de son devis : figé d'abord au taux le plus haut, il compte toujours |
| la phrase sur l'aperçu du dossier, à l'écran | sur le PDF seulement | la phrase de la TVA, qu'elle suit, n'existe que dans le PDF : `git grep -n "quand le client paie\|dès la facture" -- src` ne rend que `src/server/pdf/dossier-comptable-pdf.ts` (et un commentaire de `src/lib/fec-import.ts`) |
| la même phrase dans l'Excel du dossier (trouvaille 4) | rien | l'Excel n'écrit aucune phrase, pas même celle qui dit quand la TVA est due : `grep -n 'T(\`\|T("' src/lib/excel-du-dossier.ts` ne rend que « Total » et « Facture d'acompte, devis … ». Sa réponse « A » vise le registre du PDF. **Repris le 28 décembre 2026 sur sa réponse « Ok »** : la ligne de la facture d'acompte payée d'abord au taux le plus haut le dit (« Facture d'acompte, devis … D'abord la part au taux le plus haut », `src/lib/excel-du-dossier.ts`), avec les mots du registre écrits une fois (`D_ABORD_LE_PLUS_HAUT`) ; la phrase entière reste hors de l'Excel, au-dessus de ses titres elle casserait la ligne 1 figée et filtrée (`docs/lot-fusion-methode-d-et-prix-du-fournisseur.md`) |

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot | `git diff --name-only --cached \| wc -l` | 31, ce document et sa page compris |
| fichiers de `src/` du lot | `git diff --name-only --cached \| grep "^src/"` | 7 |
| appelants de `composerDossierComptable` | `git grep -n "composerDossierComptable(" -- src scripts appli` | 8 fichiers : le serveur (`src/server/dossier-comptable.ts`), 2 suites, 5 planches |
| appelants de `lireLeContenu`, d'où vient le contenu du dossier | `git grep -n "lireLeContenu(" -- src` | 2 : le dossier en cours (aperçu, arrêt) et le dossier arrêté refait |
| constructeurs de ce que paie un règlement | `git grep -n "reglementDe(\|reglementDeLAcompte(" -- src` | 5 : `reglementDe`, 3 appels (`reglementsDuDossier`, `src/server/dossier-comptable.ts:246`, `src/server/repositories/lignes-comptables.ts:179`)  ; `reglementDeLAcompte`, 2 (`reglementsEtAcomptesDuDossier`, la ligne de banque d'un acompte, `lignes-comptables.ts:179`) |
| constructeurs des règlements d'une facture du dossier | `git grep -n "methodeFigee:" -- src` | 2 : `src/server/repositories/ventes-du-dossier.ts:69` et le règlement retiré remis, `src/lib/annulations-au-registre.ts:117` |
| constructeurs d'une facture d'acompte du dossier | `git grep -n "dAbordLePlusHaut:" -- src/server` | 1 : `lireLesFacturesDAcompte` (et la ligne de banque, qui ne paie aucun taux) |
| ce que la correction a retiré, encore nommé | `git grep -n "lireLesAcomptesDAbordLePlusHaut\|tvaDueParReglement\|partageDAbordLePlusHaut\|acomptesDAbordLePlusHaut" -- . ':!docs' ':!CHANGELOG.md'` | 0 |
| dossiers construits à la main qui portent les champs neufs | `git grep -ln "methodeFigee\|dAbordLePlusHaut" -- scripts appli` | 10 : 7 suites, 3 planches |
| endroits qui disent quand la TVA est due | `git grep -n "quand le client paie\|dès la facture" -- src` | 1 qui s'imprime : le PDF du dossier |
| suites pures qui lisent le code du dossier | `grep -lE "lib/dossier-du-comptable\|annulations-au-registre\|pdf/dossier-comptable-pdf\|lib/fec-import\|excel-du-dossier" scripts/test-*.ts \| grep -vE "\-db\.ts$\|\-e2e\.ts$"` | 12 |
| suites en base qui passent par le dossier, les règlements ou les factures d'acompte | `grep -lE "server/dossier-comptable\"\|composerLeDossier\|arreterLeDossier\|regarderLeDossier\|emporterLeDossier\|lireFacturesDuDossier\|lireReglementsDuDossier\|paiements-facture\"\|factures-d-acompte\"\|lignes-comptables\"\|faireLaFactureDAcompte\|lireLesFacturesDAcompte" scripts/test-*-db.ts` | 36 |
| suites navigateur des écrans du dossier | `grep -lE "termines/comptable\|/comptable/clients\|composerLeDossier\|regarderLeDossier" scripts/*-e2e.ts`, plus `test-methode-des-taux-e2e` | 17 |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| `phraseDeLaMethode`, neuve (`src/lib/dossier-du-comptable.ts:430`) | `git grep -n "puis la suivante" -- src` : la phrase n'existe pas ailleurs (le réglage dit « La part à 20 % d'abord, puis la suivante. », `src/app/reglages/MethodeDesTaux.tsx:10`, et un commentaire de `src/lib/methode-des-taux.ts:23`) ; ce qui sait comment un règlement s'est partagé, `partsDesReglements` (`src/lib/exigibilite-tva.ts`), est lu par `dAbordLePlusHaut` | `git grep -n "phraseDeLaMethode(" -- src` : `src/server/dossier-comptable.ts` seul | `npx tsx scripts/test-methode-des-taux.ts`, vert ; chaque cas neuf vu rouge sur une règle cassée exprès, puis remise |
| `ReglementDeFacture.dAbordLePlusHaut`, `partageParReglement` à la place de `tvaDueParReglement` | `git grep -n "partsDesReglements(" -- src` : 4 appels ; les trois autres font le relevé (`src/lib/exigibilite-tva.ts:329`), la TVA qui attend (`:630`) et celle d'un règlement annulé (`src/server/repositories/paiements-facture.ts:713`) : aucun ne bâtit ce que paie un règlement du registre | `git grep -n "reglementDe(\|reglementDeLAcompte(" -- src` : 5 (inventaire) ; `git grep -n "tvaDue" -- src/lib/fec-import.ts` : le FEC lit `tvaDue`, inchangé | les 12 suites pures, dont `npx tsx scripts/test-fec-au-hasard.ts` (1 500 dossiers, 0 écart) et `scripts/test-fec-acomptes.ts` ; les 36 suites en base |
| `FactureDuDossier.paiements[].methodeFigee` | `git grep -n "figees: p.figees\|figees: null" -- src` : les 2 constructeurs (inventaire), tous deux tenus | `git grep -n "methodeFigee" -- src` : `reglementDe` (`partageParReglement`) seul le lit | `npx tsx scripts/test-annulations-chez-la-comptable-db.ts`, `scripts/test-corriger-chez-la-comptable-db.ts` : verts |
| `FactureDAcompteDuDossier.dAbordLePlusHaut`, lu par la jointure qui existait | `git grep -n "FactureDAcompteDuDossier\[\]>" -- src` : `lireLesFacturesDAcompte`, seul lecteur | `git grep -n "facturesDAcompte" -- src/server/dossier-comptable.ts` : le registre, le FEC, l'Excel et le .zip lisent la même liste | `npx tsx scripts/test-facture-d-acompte-db.ts`, `scripts/test-zip-du-dossier.ts`, `scripts/test-dossier-trois-fichiers.ts` : verts |
| `phraseDesTaux` dans le contenu du dossier, puis dans `DonneesDossier` | `for f in $(git grep -l "composerDossierComptable(" -- appli scripts); do grep -c phraseDesTaux $f; done` : 7 sur 7 | `git grep -n "lireLeContenu(" -- src` : le dossier en cours, l'arrêté, le refait (`lireAvecSesCorrections`, qui se compare à l'ancien par son FEC, que la phrase ne touche pas) | `npx tsx scripts/test-dossier-comptable-pdf.ts` (33), `scripts/test-photos-debout-pdf.ts`, `scripts/test-rectifications-db.ts` : verts |
| la phrase imprimée (`src/server/pdf/dossier-comptable-pdf.ts:1013`) | `git grep -n "quand le client paie\|dès la facture" -- src` : une seule phrase de la TVA imprimée | `git grep -n "composerLeDossier\|regarderLeDossier\|emporterLeDossier\|sortirLeDossier\b" -- src` : l'aperçu, les dossiers rangés, la comptable, Mes données | `npm run test:e2e -- --seulement "<les 17>"` (voir « Les contrôles ») ; le cas de l'aperçu vu rouge, la phrase retirée du PDF exprès |
| les planches du papier (5 `exemple.ts`) | `git grep -ln "methodeFigee\|dAbordLePlusHaut" -- appli` : 3 planches portent les champs neufs ; les 2 autres ne construisent ni règlement ni facture d'acompte | `git grep -n "composerDossierComptable(" -- appli` : 5 planches | `cmp` de `dossier-dit-la-methode` recomposée contre la publiée : identique ; les quatre autres : `npx tsc --noEmit` seulement, leurs dossiers portent `phraseDesTaux: null` |

## La revue indépendante

Le skill `revue-des-oublis`, sur `/home/user/Atlas-app`, une fois la demande,
les inventaires et « ce que chaque modification peut casser ailleurs » écrits.
Treize trouvailles, chacune relue dans le code : douze corrigées, une écartée
avec sa raison ; et le point qu'elle n'avait pas pu trancher, corrigé aussi.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| les appelants, le registre (`sed -n '534,536p' src/lib/dossier-du-comptable.ts`, `sed -n '95,99p' src/server/repositories/factures-d-acompte.ts`) | 1. une facture d'acompte faite en décembre pour un acompte de novembre s'imprime au registre de décembre, sans la phrase | vrai : `facturesDAcompteDuDossier` la range par sa propre date ; corrigé : `FactureDAcompteDuDossier.dAbordLePlusHaut`, lu par la jointure de `lireLesFacturesDAcompte`, et la phrase compte les factures d'acompte du registre ; cas de base « sa facture d'acompte faite en décembre », vu rouge sans elles |
| le même calcul ailleurs (`sed -n '536,548p;329,341p' src/lib/exigibilite-tva.ts`) | 2. la phrase recomptait les taux de la facture, alors que `partsDesReglements` sait comment chaque règlement s'est partagé ; un avoir qui retire tout le 10 % les faisait diverger | vrai ; corrigé : `partageParReglement` rend `dAbordLePlusHaut` du même appel que la TVA due ; cas pur de l'avoir (`scripts/test-methode-des-taux.ts`) |
| la même colonne lue deux fois (`git grep -n "tvaDeLAcompte" -- src/server/repositories/paiements-facture.ts src/server/repositories/ventes-du-dossier.ts`) | 3. `lireLesAcomptesDAbordLePlusHaut` relisait ce que `lireFacturesAvecPaiements` et `lireAcomptesAvantLaFacture` venaient de lire | vrai ; corrigé : supprimée ; la méthode passe par `methodeFigee` (`ventes-du-dossier.ts:69`) et par le `tvaDeLAcompte` des acomptes d'avant la facture ; `git diff HEAD -- src/server/repositories/paiements-facture.ts` : vide |
| le même défaut ailleurs (`sed -n '84,102p' src/lib/excel-du-dossier.ts`) | 4. l'Excel montre l'acompte tout à 20 % sans un mot | écarté : l'Excel n'écrit aucune phrase, ni celle de la TVA (`grep -n 'T(\`\|T("' src/lib/excel-du-dossier.ts`) ; sa réponse vise le registre du PDF (« Ce qui a été fait autrement ») |
| sa demande (`grep -o "A&nbsp;: en tête[^»]*»" appli/soignee/dossier-dit-la-methode.html`) | 5. la phrase des débits n'est pas sur la planche | vrai : gardée, la sienne y serait fausse, un règlement n'y partage rien (`src/lib/dossier-du-comptable.ts:440`) ; écrit dans « Ce qui a été fait autrement », et dit dans la réponse |
| le document, et la porte d'entrée (`grep -n "paie d'abord" scripts/*-e2e.ts`) | 6. aucune suite navigateur ne lisait la phrase depuis son geste ; « Les contrôles » manquait | vrai ; corrigé : cas « l'aperçu du dossier » (`scripts/test-methode-des-taux-e2e.ts`), qui lit le PDF que la visionneuse de l'aperçu charge ; vu rouge, la phrase retirée du PDF exprès ; « Les contrôles » écrit |
| les écrans atteints (`git grep -n "composerLeDossier\|regarderLeDossier\|emporterLeDossier\|sortirLeDossier\b\|sortirLesDossiers" -- src`) | 7. l'aperçu, les dossiers rangés, la comptable, Mes données : pas dans les inventaires | vrai ; aucun de ces écrans ne change, ils servent le PDF de `composerLeDossier` : l'aperçu est ouvert par le cas neuf, les autres par les 17 suites navigateur. Pas regardés à l'image : le registre n'est pas sur la première page que l'écran montre ; le papier, lui, est regardé sur la planche recomposée, identique |
| les nombres (`git diff --name-only --cached \| wc -l`) | 8. « fichiers du lot » sans son nombre | vrai ; corrigé : `git diff --name-only --cached \| wc -l` rend 31 |
| le document (`ls docs/lot-dossier-dit-la-methode.*`) | 9. « La mesure », la page et l'index manquaient | vrai ; corrigé : `node scripts/md-en-page.mjs docs/lot-dossier-dit-la-methode.md`, et `manquesDuDocument` (`scripts/_document-de-retour.mjs`) rend `[]` |
| la mémoire (`git diff --cached --stat -- TODO.md`) | 10. `TODO.md` disait encore « à lui de choisir » | vrai ; corrigé : la section porte sa réponse (`TODO.md:99`), et le point de la méthode est barré ; `npx tsx scripts/test-todo-sans-titre-menteur.ts` vert |
| la mémoire (`grep -n "lot-dossier-dit-la-methode" CHANGELOG.md`) | 11. pas d'entrée au `CHANGELOG.md` | vrai ; corrigé : `CHANGELOG.md:11`, sous `## 2026-12-27` |
| la mémoire (`sed -n '184p' docs/lot-tva-methode-d.md`) | 12. le document de la méthode disait le point ouvert | vrai ; corrigé : tranché ; de même la ligne « A ou B » de `docs/lot-planche-dossier-dit-la-methode.md` |
| la mémoire (`grep -n "^## §780" ARCHITECTURE.md`) | 13. §780 (§776 avant la fusion de `main`) ne disait pas que le registre l'écrit | vrai ; corrigé : une ligne à son tableau, avec sa raison (`ARCHITECTURE.md:45223`) |
| ce qu'elle n'a pas pu vérifier | les suites, `tsc`, la planche recomposée, les écrans, le niveau du seul lot ; et un règlement qui paie seul toute une facture à deux taux, qui faisait écrire la phrase | joué : « Les contrôles » ; le niveau se mesure sur la branche entière (la méthode et ce lot partent ensemble) ; le règlement qui paie tout : corrigé, il ne compte plus (`partageParReglement`), cas pur et cas de base « payée seule d'un coup », vus rouges sans la règle |

## Les contrôles, avec leurs chiffres

- `npx tsc --noEmit` : 0 erreur.
- Gardes : `test-pas-de-doublon.ts`, `test-pas-de-code-mort.ts`,
  `test-couches.ts`, `test-pas-de-pansement.ts`, `test-aucun-tiret.ts`,
  `test-nom-cause.ts`, `test-todo-sans-titre-menteur.ts`,
  `garde-doublons.mjs` : verts.
- Suites pures : les 12 de l'inventaire, `test-methode-des-taux.ts`,
  `test-exigibilite-tva.ts` : vertes ; `test-fec-au-hasard.ts` : 1 500
  dossiers, 0 écart.
- Suites en base, base montée (`source scripts/monter-base-locale.sh`) : les
  36 de l'inventaire et `test-photos-debout-pdf.ts`, 37 sur 37 vertes, sur le
  code corrigé ; `test-methode-des-taux-db.ts` : 23 cas, dont 7 sur le
  registre.
- `npx eslint` sur les fichiers du lot : 0 erreur (5 avertissements : les
  `exemple.ts` des planches, que la configuration écarte).
- `node scripts/verifier-memoire.mjs` : « Mémoire du dépôt cohérente ».
- Vus rouges, la règle cassée exprès puis remise (`cmp` contre la copie) :
  les factures d'acompte oubliées (1 cas de base rouge) ; la facture payée
  d'un coup comptée (1 cas de base, 1 cas pur) ; la méthode figée de
  l'acompte oubliée (1 cas pur) ; la phrase retirée du PDF (le cas navigateur
  de l'aperçu, seul rouge de sa suite, 5 sur 6).
- La planche recomposée depuis le code : identique à la publication (`cmp`).
- Suites navigateur, sur le code corrigé
  (`npm run test:e2e -- --seulement "<les 17 de l'inventaire>"`) : 17 sur 17
  réussies, dont le cas neuf de l'aperçu. Avant la correction de la revue,
  les mêmes 17 : 17 sur 17.
- `npm run niveau` : niveau 3, pour la branche entière (la migration 0268 de
  la méthode) ; `npm run verifier:avant-livraison` attend son « oui ».

## La mesure

- trouvé par la revue : 13
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert

| Point | Qui le tranche |
|---|---|
| la batterie du niveau 3 (`npm run verifier:avant-livraison`) de la branche, la méthode et cette phrase ensemble, puis `main` | lui : son « go » (sa règle du 21 décembre 2026) |
