# La batterie commune des trois lots : le devis repris, ce que vous facturez, la dictée coupée

Le 28 décembre 2026, sur la branche `claude/pensive-noether-enq6ik`. Trois lots
réunis avec `main` pour une seule batterie, à ta demande : le mien (« Reprendre
son devis », lots 1 à 4 : `docs/lot-forme-cause-toutes-les-phrases.md`,
`docs/lot-supprimer-un-texte.md`, `docs/lot-tableau-en-cases.md`,
`docs/lot-ce-qui-manquait.md`, `docs/lot-la-facture-en-cases.md`), celui de la
session 7 (« Ce que vous facturez », les factures Cause :
`docs/lot-ce-que-vous-facturez.md`) et celui de la session 8 (la dictée coupée
par la veille, le prix sous la ligne qui dit l'article :
`docs/lot-dictee-coupee-et-prix-sous-la-bonne-ligne.md`). Ce document dit ce
que la rencontre a demandé, ce que la revue a trouvé, ce qui a été trouvé en
fusionnant, et la batterie.

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| prendre la session 7 | fait : `69995f9dc`, sa dernière poussée, est dans la branche ; la session a répondu que rien d'autre n'était à prendre | `git log HEAD..origin/claude/relaxed-noether-61oz7k --oneline` : 0 commit |
| prendre la session 8 | fait : `985bd5cfa` est dans la branche ; même réponse | `git log HEAD..origin/claude/tender-gauss-3kcubx --oneline` : 0 commit |
| prendre `main` | fait : `e810d1848` | `git log HEAD..origin/main --oneline` : 0 commit |
| les numéros de migration | les miennes deviennent 0277 et 0278 (`main` avait pris 0273 ; 0260 la suit pour rester devant elle) ; celles de la session 7, 0279 et 0280 (une branche active tenait 0275 avant elle) | `scripts/test-numeros-migrations.ts` ; `drizzle/0277_le_tableau_en_cases.sql` à `drizzle/0280_relances_factures_atlas.sql` |
| les paragraphes d'`ARCHITECTURE.md` | `main` garde §780 à §782 ; la session 7 §783, la session 8 §784, les miens §785 à §787 ; chaque renvoi relu | `grep -n '^## §78' ARCHITECTURE.md` |
| deux règles pour borner une référence d'article | une seule : `referenceDuPrix` de `main` (60 signes, coupe) ; la mienne (`referenceAdmise`, 80, refusait) fondue dedans, la base bornée à 60 | `src/lib/prix-achat.ts` ; `git grep -n -w referenceAdmise` : 0 |
| la facture en cases perdait « Opérations » | une case de la facture, obligatoire dès qu'elle dit ce qu'elle facture, dans le tableau de l'appli, rangée par la photo | `src/lib/tableau-en-cases.ts` ; `test-facture-en-cases-db`, `test-tableau-en-cases` |
| la revue indépendante : 11 trouvailles | 11 vraies : 10 corrigées, 1 (le document de la rencontre) tenue par ce document | la section « La revue indépendante » |
| la batterie | À REMPLIR | `npm run verifier:avant-livraison` |

## Ce que la correction a supprimé

- `referenceAdmise` (`src/lib/prix-achat.ts`), la seconde règle de la longueur
  d'une référence, et sa borne à 80 dans 0277 et 0278 : `referenceDuPrix` et
  `REFERENCE_AU_PLUS` les remplacent.
- La liste des références écrite à la main pour la facture d'acompte
  (`composerFactureDAcomptePdf`) : elle lit maintenant la liste de la facture,
  moins l'échéance et la date des travaux.
- Le bloc client d'avant dans `document-commun.ts` : la fusion n'en garde
  qu'un, `lignesDuClient`, qui prend « Lieu des travaux » de la session 7.
- Les deux anciens noms de fichier que lisaient `test-migration-0277` et
  `test-migration-0278`.

## Ce qui a été fait autrement, et pourquoi

- **Les migrations 0262 et 0263 de la session 7 gardent leur numéro**, sous les
  0264 à 0273 de `main`. Sur ta base, elles passeront après 0273 ; sur une base
  neuve, avant. Elles ne font qu'ajouter des colonnes vides (`ADD COLUMN IF NOT
  EXISTS`, `grep -vE '^\s*--' drizzle/0262_*.sql drizzle/0263_*.sql`) et
  qu'aucune migration de `main` ne lit : l'ordre n'y change rien. Les
  renuméroter aurait touché 34 fichiers pour rien.
- **§783 est aussi pris par une branche active** (`festive-fermi`, « La facture
  d'acompte pour tous »), qui n'a pas de migration en conflit. La règle des
  paragraphes renumérote à la fusion : c'est elle qui prendra le suivant, et
  `verifier-memoire` le lui dira.
- **Une case qui s'impose sans place** prend la case vide la plus large, puis la
  plus large de celles qui ne s'imposent pas. Le second cas ne se voit que sur
  une photo de facture à six cases toutes remplies : la plus large cède, ce
  qu'il peut changer dans « Votre tableau ».

## La demande

> Prend la 7 et la 8 avec toi et joue une batterie pour vous 3
> Vérifie qu'il n'y a pas de doublon pas de rustine tout soit corriger à la racine
> Je veux des teste en base réel pour vérifier avec plusieurs situation que tout fonctionne et rien n'ai passer ailleurs
> Corrige à chaque problème et revérifie que ça fonctionne

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers des trois lots contre `main` | `git diff --name-only origin/main...HEAD \| wc -l` | 318 |
| commits des trois lots et de la rencontre | `git rev-list origin/main..HEAD \| wc -l` | 76 |
| migrations des trois lots | `git diff --name-only origin/main -- drizzle \| grep '\.sql$'` | 6 : 0262 et 0263, 0277 et 0278, 0279 et 0280 |
| migrations au-dessus de 0273 sur toutes les branches | `for b in $(git for-each-ref --format='%(refname:short)' refs/remotes/origin/); do git ls-tree --name-only $b drizzle/ \| grep -E '^drizzle/(027[4-9]\|028)'; done` | 4 avant la rencontre : 0274 (`festive-fermi`), 0275 deux fois (`blissful-galileo`, la session 7), 0276 (la session 7) |
| renvois à 0275 ou 0276 qui restent | `git grep -n -E '\b027[56]\b' -- src scripts drizzle` | 0 |
| fichiers `.sql` cités par une suite et absents | `for f in $(git grep -h -o -E '0[0-9]{3}_[a-z0-9_]+\.sql' -- scripts src \| sort -u); do [ -f drizzle/$f ] \|\| echo $f; done` | 17, tous des noms d'essai (`0001_a.sql`, `0215_y.sql`…) ; 2 avant la correction (`0260_le_tableau_en_cases.sql`, `0273_la_facture_en_cases.sql`) |
| documents de lot des trois lots | `git diff --name-only origin/main \| grep -E '^docs/lot-[^/]+\.md$'` | 27, ce document compris |
| appelants de `referenceDuPrix` | `git grep -n 'referenceDuPrix(' -- src` | 8 |
| `referenceAdmise` qui reste | `git grep -n -w referenceAdmise -- src scripts` | 0 |
| qui construit la situation d'une pièce | `git grep -n 'situationDeLaPiece(' -- src` | 3 (la règle, le devis, la facture) |
| qui lit ce qu'une partie doit porter | `git grep -n 'obligatoires(' -- src` | 4 |
| qui lit le tableau de l'appli | `git grep -n 'formeDeLAppli\|partieDeLAppli' -- src` | 13 lignes, dans `tableau-en-cases.ts` et `reglages-du-papier.ts` |
| qui lit la liste des références de la facture | `git grep -n 'referencesDeLaFacture(' -- src` | 3 (sa définition, la page en cases, la facture d'acompte) |
| appelants de `factureNeuve` | `git grep -n 'factureNeuve(' -- scripts \| grep -v _facture-neuve-e2e.ts` | 9 |
| renvois à §783 et §784 | `git grep -n -E '§ ?783\b' -- ARCHITECTURE.md` ; même chose pour 784 | 5 et 4, chacun relu |
| suites en base des modules que les fusions touchent | `grep -lE 'lib/tableau-en-cases"\|pdf/facture-pdf"\|pdf/document-commun"\|lib/prix-achat"\|repositories/lignes-prix"\|lib/reglages-du-papier"\|pdf/devis-pdf"' scripts/test-*.ts \| grep -v e2e`, plus les quatre suites des migrations | 140 |
| suites en base des modules que la revue a fait corriger | `grep -lE 'lib/tableau-en-cases"\|pdf/facture-pdf"\|lib/reglages-du-papier"\|repositories/factures-d-acompte"\|repositories/export-entreprise"\|repositories/fermeture-compte"\|repositories/factures-atlas"' scripts/test-*.ts \| grep -v e2e`, plus cinq suites des migrations | 52 |
| fichiers relus par les deux gardes d'écriture | les fichiers des commits de la rencontre et ceux que ses fusions ont résolus à la main | 49, 0 refus |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| une seule borne de la référence (`referenceDuPrix`, 60) | `git grep -n "slice(0, 60)\|slice(0, 80)" -- src` : une ligne d'arrosage, une demande envoyée, pas un prix | 8 appels : le devis, la facture, les prix du fournisseur, la reprise | `test-prix-achat` (28), `test-facture-en-cases-db`, `test-migration-0277` et `0278` (rouges à 61), les 140 suites de la première passe |
| les migrations renumérotées (0277, 0278, 0279, 0280) | les fichiers cités et absents : 2, corrigés | `run-migrations.ts` les suit par leur nom ; la base d'essai les a rejouées sans erreur (`CREATE TABLE IF NOT EXISTS`) | `test-numeros-migrations`, `test-migrations-sous-rls`, `test-plancher-du-retour`, `test-export-entreprise`, `test-fermeture-compte-db` |
| « Opérations », case obligatoire de la facture, dans le tableau de l'appli | les références de la forme Cause sans donnée de case : `referencesDuDevis` les a toutes ; celles de la facture, toutes depuis | `situationDeLaPiece` 3, `obligatoires` 4, le tableau de l'appli 13 lignes ; « Votre tableau », « L'allure », la photo | `test-tableau-en-cases` (28), `test-facture-en-cases-db` (rouge sans l'obligation, sans la référence), `test-reglages-du-papier`, `test-tableau-en-cases-db`, `test-tableau-en-cases-pdf`, `test-allure-photo-db` ; les suites navigateur plus bas |
| la case vide prise d'abord (`avecLesObligatoires`) | la même règle sert le devis (« Début des travaux ») : un devis à cinq cases a toujours la place | les trois chemins : l'appli, « Comme le devis », la photo | `test-tableau-en-cases`, rouge sans la règle |
| « Date de l'opération » à la date des travaux | les règles de la facture relues : « Date d'échéance », « Date des travaux » avant « Date » | `rangerLIntitule`, la photo d'une facture | `test-tableau-en-cases`, rouge sans la règle ; un vrai modèle : pas vérifié ICI |
| la facture d'acompte lit la liste de la facture | `git grep -n '\["Date", jourNumerique' -- src/server/pdf` : 0 | `composerFactureDAcomptePdf` : la facture d'acompte née, son aperçu | `test-facture-pdf` (rouge sans le filtre), `test-facture-d-acompte-db`, `test-identite-entreprise`, `test-logo-a-sa-place-pdf` |
| `factureNeuve` à options, le bloc client avec « Lieu des travaux » de la session 7, `naitPayee` | `git grep -n 'sansLieuDesTravaux' -- src` : la forme Cause et la page en cases | 9 suites navigateur ; tous les PDF | `test-facture-x-de-l-ecran-e2e`, `test-fiche-sans-pastille-e2e`, `test-facture-en-cases-e2e`, les suites PDF de la première passe |
| les renvois d'`ARCHITECTURE.md` | `git grep -n -E '§ ?78[0-7]\b'` dans la mémoire du dépôt, relus un à un | la mémoire du dépôt | `node scripts/verifier-memoire.mjs` (il ne lit pas les renvois : relus à la main) |

## La revue indépendante

Faite par le skill `revue-des-oublis` sur les cinq commits de la rencontre
(`fdd93ec52`, `0277963e8`, `404d27e21`, `951c4ece7`, `83408e0bb`), avant la
batterie. En même temps, la première passe de 140 suites en base a trouvé la
trouvaille 1 par elle-même (138 vertes, les deux suites des migrations rouges).

| # | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| 1 | les suites de 0277 et 0278 lisent `0260_le_tableau_en_cases.sql` et `0273_la_facture_en_cases.sql`, que la renumérotation a retirés | vrai, corrigé : `scripts/test-migration-0277-base-habitee.ts:16`, `scripts/test-migration-0278-base-habitee.ts:18` ; vertes, puis rouges à la borne 61 |
| 2 | pas de document de retour de la rencontre, pas de trace de la batterie | vrai : ce document, écrit après la revue |
| 3 | « Date de l'opération » tombait sur « Opérations », et la case aurait imprimé « Prestations de services » sous une date | vrai, corrigé : la règle de la date des travaux la prend (`src/lib/tableau-en-cases.ts`, `REGLES`) ; rouge sans elle |
| 4 | « Comme le devis » à six cases : « Opérations » prenait la case la plus large qui ne s'impose pas, même remplie (l'échéance, la date des travaux), contre ce que le commentaire promettait | vrai, corrigé : la case vide d'abord (`avecLesObligatoires`) ; un cas neuf, rouge sans la règle |
| 5 | « Opérations » manquait au tableau de l'appli : « Votre tableau » ne la montrait pas, la page l'ajoutait seule | vrai, corrigé : `COLONNES_DE_L_APPLI` ; rouge sans elle. La facture a maintenant ses six cases, le plus qu'une partie tienne : pour en ajouter une, il en retire une autre |
| 6 | trois renvois d'`ARCHITECTURE.md` disaient §783 pour le paragraphe de la session 8, devenu §784 | vrai, corrigé (`ARCHITECTURE.md` et le document de la session 8). Le message de `83408e0bb` disait « rien ne le citait ailleurs » : faux, la recherche n'avait pas relu `ARCHITECTURE.md` lui-même |
| 7 | deux renvois disaient §780 pour la facture Cause (§783) | vrai, corrigé ; le défaut venait de la branche de la session 7 |
| 8 | « Opérations » absente de §787, de `CHANGELOG.md` et de `HANDOVER.md` | vrai, corrigé : trois lignes à §787, la tête de `HANDOVER.md`, l'entrée du jour |
| 9 | le document du lot 4 cite `referenceAdmise`, retirée, et des nombres que ses commandes ne redonnent plus | vrai, corrigé : la ligne dit sa fusion dans `referenceDuPrix` ; les inventaires disent qu'ils ont été tirés à sa livraison (`74d3e03`) |
| 10 | la facture d'acompte écrivait à la main sa liste de références, à côté de la liste unique | vrai, corrigé : elle lit `referencesDeLaFacture`, moins l'échéance et la date des travaux ; un cas neuf dans `test-facture-pdf`, rouge sans le filtre |
| 11 | 0275 pris deux fois : `blissful-galileo` le tenait avant la session 7 ; §783 pris aussi par `festive-fermi` | vrai : 0275 et 0276 deviennent 0279 et 0280. §783 reste à la session 7, l'autre branche renumérotera à sa fusion (« Ce qui a été fait autrement ») |

Ce qu'elle n'a pas pu vérifier : les suites (lancées ici, chiffres plus haut et
plus bas) ; la migration 0260 chez toi (elle n'a jamais quitté ma branche : ton
espace ne suit que `main`) ; l'ordre d'arrivée des autres branches sur `main`.

## La batterie

À REMPLIR

## Ce qui reste ouvert

- **Sur un vrai modèle, pas vérifiable ICI** : la photo d'une facture ou d'un
  devis en cases (`npx tsx scripts/eprouver-tableau-de-la-photo.mts`), et les
  deux épreuves de la session 8 contre OpenAI (`scripts/eprouver-*.mts`). À
  jouer sur ton espace.
- **Les deux branches actives** qui tiennent un numéro voisin : `festive-fermi`
  (0274, §783) renumérote son paragraphe à sa fusion ; `blissful-galileo` garde
  0275, qui est maintenant libre sur `main`.
- **Ce que les trois lots laissent ouvert**, inchangé : les questions de la
  session 7 à sa comptable (`docs/lot-ce-que-vous-facturez.md`), les planches
  qui attendent ton choix (`TODO.md`).

## La mesure

- trouvé par la revue : 11
- trouvé par le patron après livraison : 0
