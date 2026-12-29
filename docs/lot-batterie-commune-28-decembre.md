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
| prendre `main` | fait : `e810d1848` pour la batterie, puis `main` refusionné deux fois après elle (le registre sous le SIRET, puis les conditions générales), et une dernière juste avant la poussée | `git log HEAD..origin/main --oneline` : 0 commit |
| les numéros de migration | les miennes deviennent 0277 et 0278 (`main` avait pris 0273 ; 0260 la suit pour rester devant elle) ; celles de la session 7, 0279 et 0280 (une branche active tenait 0275 avant elle) | `scripts/test-numeros-migrations.ts` ; `drizzle/0277_le_tableau_en_cases.sql` à `drizzle/0280_relances_factures_atlas.sql` |
| les paragraphes d'`ARCHITECTURE.md` | `main` garde §780 à §784 (§783 et §784, pris par un autre lot pendant la batterie) ; la session 7 §785, la session 8 §786, les miens §787 à §789 ; chaque renvoi relu | `grep -n '^## §78' ARCHITECTURE.md` |
| deux règles pour borner une référence d'article | une seule : `referenceDuPrix` de `main` (60 signes, coupe) ; la mienne (`referenceAdmise`, 80, refusait) fondue dedans, la base bornée à 60 | `src/lib/prix-achat.ts` ; `git grep -n -w referenceAdmise` : 0 |
| la facture en cases perdait « Opérations » | une case de la facture, obligatoire dès qu'elle dit ce qu'elle facture, dans le tableau de l'appli, rangée par la photo | `src/lib/tableau-en-cases.ts` ; `test-facture-en-cases-db`, `test-tableau-en-cases` |
| la première revue, avant la batterie : 11 trouvailles | 11 vraies : 10 corrigées, 1 (le document de la rencontre) tenue par ce document | la section « La revue indépendante » |
| la batterie | jouée sur ton « oui », en 1 h 47 : code 1. Huit étapes vertes sur dix ; 811 suites en base sur 813, 286 suites navigateur sur 287. Les trois rouges venaient de la rencontre des lots : corrigés à leur source, rejoués verts | `npm run verifier:avant-livraison` ; la section « La batterie » |
| la seconde revue, sur les corrections de la batterie : 13 trouvailles | 12 vraies et corrigées ; 1 écartée avec sa raison | la section « La revue indépendante » |
| un chantier fini attendait encore un jour | il n'attend plus rien, où qu'on le lise : le planning, ses demi-journées, l'assistant, sa reprise | `estFini`, `src/lib/chantier-etat.ts` ; `test-etat-envoi`, `test-planning-repo`, `test-creneaux-chantier`, `test-reprendre-ou-il-en-etait` |
| la seconde batterie, sur ton « oui » | verte au commit `c73e0119e` : les dix étapes, 815 suites en base sur 815, 288 suites navigateur sur 288, la connexion derrière un proxy. Une première tentative n'a rien mesuré : le conteneur a redémarré et la base ne répondait plus ; remontée, la batterie a été rejouée entière | `npm run verifier:avant-livraison -- --forcer` : « Batterie complète au vert » |
| la poussée sur `main` | faite après la batterie verte, `main` refusionné juste avant | `git log origin/main --oneline -1` |
| les suites navigateur des écrans que les corrections touchent | 86 vertes sur 86, le planning et chaque écran du chantier, de la facture et de l'assistant ; le rouge intermittent de la fiche client, joué parmi elles, n'est pas revenu | `npm run test:e2e -- --seulement "<les 86>"` : « 86/86 suites réussies » |
| la seconde fusion de `main`, le registre sous le SIRET | les deux corrections des coordonnées d'un client réunies en une porte, `completerSaFicheDeLaSaisie`, qui lit « À l'étranger » sur la fiche ; nos paragraphes deviennent §785 à §789 | `src/server/repositories/clients.ts` ; `test-siret-du-client-db` |
| la troisième revue, sur la fusion : 11 trouvailles | 11 vraies : 10 corrigées ; la onzième (le n° TVA seul à la création) reste ton choix, comme la session 7 l'avait laissé, et son commentaire ne ment plus | la section « La revue indépendante » |
| un client reconnu à l'étranger | l'écran de création referme sa case SIRET, comme pour un client venu de sa fiche, et la porte ne l'écrit par aucun des cinq chemins | `ClientReconnu.aLEtranger` ; `test-siret-du-client-db`, `test-repartir-du-client-e2e` |
| ce que la saisie porte pour la fiche, lu deux fois | une seule lecture, `ceQuiVaSurSaFiche` (`src/lib/saisie-fiche-client.ts`), pour la création, « Facturer » et la reprise | `git grep -n -F 'ceQuiVaSurSaFiche(' -- src` : 3 appels |
| le rouge intermittent de la fiche client | préexistant, rouge sur `main` propre aussi ; mesuré ici image par image : un vrai écran blanc entre deux écrans quand il touche un nom pendant le préchargement. Laissé à son propre lot : il touche toute la navigation | `TODO.md:61` |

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
- **Après la batterie** : la capitale écrite à la main dans `articleDuPrix`
  (`src/lib/prix-achat.ts`), que `enCapitale` fait ; les deux mentions de la
  facture (`entrepriseCeQueVousFacturez`, `entrepriseTvaSurLesDebits`) dans
  `identiteDeLEmetteur`, la liste que le contrat d'entretien fige : elles vivent
  dans `emetteurDeLaFacture` ; la requête de l'émetteur que l'exemple de facture
  écrivait pour lui seul (`exempleAImprimer`), qui lit `emetteurDuJour` ;
  `Boolean(c.factureEnvoyeeAt || c.termineAt)` écrit dans `ongletDepuisJalons`,
  que `estFini` dit pour tous ; les jalons de fin déclarés trois fois, un seul
  type (`JalonsDeFin`) ; le filtre `!c.datePlanifiee` de l'assistant
  (`src/server/ai/tools/lire-planning.ts`), sa propre idée de ce qui attend un
  jour, remplacée par la règle du planning.

## Ce qui a été fait autrement, et pourquoi

- **Les migrations 0262 et 0263 de la session 7 gardent leur numéro**, sous les
  0264 à 0273 de `main`. Sur ta base, elles passeront après 0273 ; sur une base
  neuve, avant. Elles ne font qu'ajouter des colonnes vides (`ADD COLUMN IF NOT
  EXISTS`, `grep -vE '^\s*--' drizzle/0262_*.sql drizzle/0263_*.sql`) et
  qu'aucune migration de `main` ne lit : l'ordre n'y change rien. Les
  renuméroter aurait touché 34 fichiers pour rien.
- **`festive-fermi`, une branche active, tient aussi §783** (« La facture
  d'acompte pour tous »), qui n'a pas de migration en conflit. La règle des
  paragraphes renumérote à la fusion : c'est elle qui prendra le suivant, et
  `verifier-memoire` le lui dira.
- **Une case qui s'impose sans place** prend la case vide la plus large, puis la
  plus large de celles qui ne s'imposent pas. Le second cas ne se voit que sur
  une photo de facture à six cases toutes remplies : la plus large cède, ce
  qu'il peut changer dans « Votre tableau ».
- **Les numéros de la première revue sont ceux d'avant la seconde fusion** :
  pendant la batterie, un autre lot a pris §783 et §784 sur `main`. Ils y
  restent ; nos paragraphes §783, §784 et §785 à §787 deviennent §785, §786 et
  §787 à §789, et leurs renvois avec eux, classés un à un selon le côté qui
  les avait écrits (aucun douteux). Les lignes de la première revue, et les
  récits d'une renumérotation passée, gardent les numéros qu'ils lisaient,
  avec le nouveau entre parenthèses.
- **Le n° TVA d'une entreprise à l'étranger ne s'ouvre pas seul à la
  création.** La fiche le montre seul ; la création n'ouvre sa rangée que par
  le SIRET, et la session 7 a laissé la rangée au n° TVA seul à ton choix
  (`scripts/test-repartir-du-client-e2e.ts` : « un écran à dessiner, s'il le
  veut »). Le n° reste sur sa fiche, rien ne bloque la création ; le
  commentaire de l'écran, qui promettait « les mêmes cases que sa fiche », le
  dit maintenant.
- **La reprise d'un chantier passe toute la saisie à la porte de la fiche**,
  comme la création, au lieu de ses seuls numéros : un client retrouvé par son
  nom y reçoit l'e-mail ou le téléphone qui lui manquaient, le vide seul, comme
  à la création.
- **Le premier remède du contrat d'entretien est refusé et retiré** : il
  retirait les deux mentions de la facture au moment de l'envoi, avec une
  exception de lint pour la variable écartée. `test-pas-de-pansement` le
  refuse, et c'était une correction dans l'appelant. La racine : la liste
  commune ne les porte plus, la facture les ajoute.
- **Fini, un chantier se reprend sur sa facture** (`/chantiers/<id>/facture`),
  là où « Terminés » l'ouvre déjà (`src/app/termines/ListeTermines.tsx`) :
  aucune destination nouvelle.
- **Le rouge intermittent de la fiche client n'est pas corrigé ici.** Il est
  sur `main` propre (`TODO.md:61`), et sa cause, mesurée ici, est la
  navigation de toute l'appli : au toucher pendant le préchargement, Next
  change l'adresse sur un cadre vide au lieu de l'écran d'attente. Le corriger
  touche chaque lien ; c'est un lot à lui.

## La demande

> Prend la 7 et la 8 avec toi et joue une batterie pour vous 3
> Vérifie qu'il n'y a pas de doublon pas de rustine tout soit corriger à la racine
> Je veux des teste en base réel pour vérifier avec plusieurs situation que tout fonctionne et rien n'ai passer ailleurs
> Corrige à chaque problème et revérifie que ça fonctionne

## Les inventaires

Tirés au commit `477ff6f02`, une fois `main` refusionné.

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers des trois lots contre `main` | `git diff --name-only origin/main...HEAD \| wc -l` | 335 |
| commits des trois lots et de la rencontre | `git rev-list origin/main..HEAD \| wc -l` | 84 |
| migrations des trois lots | `git diff --name-only origin/main -- drizzle \| grep '\.sql$'` | 6 : 0262 et 0263, 0277 et 0278, 0279 et 0280 |
| migrations au-dessus de 0273 sur toutes les branches | `for b in $(git for-each-ref --format='%(refname:short)' refs/remotes/origin/); do git ls-tree --name-only $b drizzle/ \| grep -E '^drizzle/(027[4-9]\|028)'; done` | 4 avant la rencontre : 0274 (`festive-fermi`), 0275 deux fois (`blissful-galileo`, la session 7), 0276 (la session 7) |
| renvois à 0275 ou 0276 qui restent | `git grep -n -E '\b027[56]\b' -- src scripts drizzle` | 0 |
| fichiers `.sql` cités par une suite et absents | `for f in $(git grep -h -o -E '0[0-9]{3}_[a-z0-9_]+\.sql' -- scripts src \| sort -u); do [ -f drizzle/$f ] \|\| echo $f; done` | 17, tous des noms d'essai (`0001_a.sql`, `0215_y.sql`…) ; 2 avant la correction (`0260_le_tableau_en_cases.sql`, `0273_la_facture_en_cases.sql`) |
| documents de lot des trois lots | `git diff --name-only origin/main \| grep -E '^docs/lot-[^/]+\.md$'` | 27, ce document compris |
| appelants de `referenceDuPrix` | `git grep -n 'referenceDuPrix(' -- src` | 8 |
| `referenceAdmise` qui reste | `git grep -n -w referenceAdmise -- src scripts` | 0 |
| qui construit la situation d'une pièce | `git grep -n 'situationDeLaPiece(' -- src` | 3 (la règle, le devis, la facture) |
| qui lit ce qu'une partie doit porter | `git grep -n 'obligatoires(' -- src` | 4 |
| qui lit le tableau de l'appli | `git grep -n 'formeDeLAppli\|partieDeLAppli' -- src` | 15 lignes, dans `tableau-en-cases.ts` et `reglages-du-papier.ts` |
| qui lit la liste des références de la facture | `git grep -n 'referencesDeLaFacture(' -- src` | 3 (sa définition, la page en cases, la facture d'acompte) |
| appelants de `factureNeuve` | `git grep -n 'factureNeuve(' -- scripts \| grep -v _facture-neuve-e2e.ts` | 9 |
| renvois à la facture Cause et à la dictée coupée, §785 et §786 depuis la seconde fusion | `git grep -n -E '§ ?785\b' -- ARCHITECTURE.md` ; même chose pour 786 | 5 et 4, chacun relu |
| suites en base des modules que les fusions touchent | `grep -lE 'lib/tableau-en-cases"\|pdf/facture-pdf"\|pdf/document-commun"\|lib/prix-achat"\|repositories/lignes-prix"\|lib/reglages-du-papier"\|pdf/devis-pdf"' scripts/test-*.ts \| grep -v e2e`, plus les quatre suites des migrations | 140 |
| suites en base des modules que la première revue a fait corriger | `grep -lE 'lib/tableau-en-cases"\|pdf/facture-pdf"\|lib/reglages-du-papier"\|repositories/factures-d-acompte"\|repositories/export-entreprise"\|repositories/fermeture-compte"\|repositories/factures-atlas"' scripts/test-*.ts \| grep -v e2e`, plus cinq suites des migrations | 52 |
| fichiers relus par les deux gardes d'écriture | `git diff --name-only origin/main...HEAD -- src scripts`, ceux qui existent : chacun passé à `garde-tirets.mjs` et `garde-doublons.mjs` | 251, 0 refus |
| appelants de la règle du planning | `git grep -n -F 'getPlanificationEtat(' -- src \| grep -v 'export function'` | 6 |
| qui dit qu'un chantier est fini | `git grep -n -F 'estFini(' -- src \| grep -v 'export function'` | 4 : le planning, la reprise, les demi-journées, les onglets |
| déclarations des jalons de fin | `git grep -n -w JalonsDeFin -- src` | 8 lignes, une seule définition (`src/lib/chantier-etat.ts`) |
| appelants de l'émetteur du jour | `git grep -n -F 'emetteurDuJour(' -- src \| grep -v 'export'` | 6 |
| appelants de l'émetteur de la facture | `git grep -n -F 'emetteurDeLaFacture(' -- src \| grep -v 'export'` | 3 : les deux factures nées, l'émetteur du jour |
| appelants de l'identité seule | `git grep -n -F 'identiteDuJour(' -- src \| grep -v 'export'` | 1 : l'en-tête du contrat d'entretien |
| appelants de la reprise | `git grep -n -F 'lienDeReprise(' -- src \| grep -v 'export'` | 2 : l'accueil, l'adresse du chantier |
| suites en base qui atteignent l'émetteur ou le prix | `git grep -l -E "ceQueVousFacturez\|CeQueVousFacturez\|TvaSurLesDebits\|tvaExigibilite\|emetteurDuJour\|exempleAImprimer\|acompte" -- 'scripts/test-*.ts' \| grep -v e2e`, plus celles qui importent les fichiers des deux premières corrections et les cinq gardes | 98 |
| suites en base des corrections de la seconde revue | `git grep -lE "getPlanificationEtat\|ongletDepuisJalons\|estFini\|lienDeReprise\|getNextAction\|lirePlanning\|lire-planning\|getChantierPourHub\|genererPdfFactureExemple\|emetteurDuJour\|identiteDuJour\|PlanningClient\|chantier-etat\|onglet-chantier" -- 'scripts/test-*.ts' \| grep -v -- "-e2e.ts$"`, plus le contrat, le planning, le passage, la 0264 | 24 |
| suites navigateur des écrans touchés par les corrections | `git grep -lE "/planning" -- 'scripts/test-*-e2e.ts'`, plus celles qui ouvrent l'adresse d'un chantier, l'exemple de facture, l'assistant au planning | 86 |
| les portes qui complètent la fiche d'un client | `git grep -n -F 'completerSaFicheDeLaSaisie(' -- src \| grep -v 'export async function'` | 3 : la création, « Facturer », la reprise |
| qui lit les cases d'un client | `git grep -n -F 'casesDuClient(' -- src \| grep -v 'export function'` | 7 : la fiche et son enregistrement, la création, la porte de la fiche, la pastille lue du nom, la reprise du registre (deux, le n° TVA seul, que « À l'étranger » ne change pas) |
| qui lit ce que la saisie porte pour la fiche | `git grep -n -F 'ceQuiVaSurSaFiche(' -- src \| grep -v 'export function'` | 3 : la création, « Facturer », la reprise |
| qui lit la liste des clients reconnaissables | `git grep -n -F 'clientsQuOnPeutReconnaitre(' -- src \| grep -v 'export function'` | 5 : la reconnaissance, l'enregistrement, l'import d'un tableau, l'import des pièces (deux) |
| renvois à nos paragraphes, §785 à §789 | `git grep -o -E '§ ?78[5-9]\b' -- ':!*.html' \| wc -l` | 76 |
| renvois à §783 et §784, ceux de `main`, fichier par fichier | `diff <(git grep -c -E '§ ?78[34]\b' origin/main -- ':!*.html') <(git grep -c -E '§ ?78[34]\b' HEAD -- ':!*.html')`, préfixes ôtés | 4 fichiers diffèrent, chacun voulu : ce document (les numéros de la première revue), `HANDOVER.md` (la ligne qui dit §783 et §784 à `main`), les récits de renumérotation de `docs/lot-ce-que-vous-facturez.md` et de `docs/lot-dictee-coupee-et-prix-sous-la-bonne-ligne.md` |
| suites en base de la fusion et de ses corrections | `git grep -lE "reprendreChantierAction\|garderSurSaFicheAction\|saisie-fiche-client\|clientsQuOnPeutReconnaitre\|reconnaitreLeClient\|completerSaFicheDeLaSaisie\|casesDuClient\|creerChantierAction\|enregistrerSesCoordonneesAction\|aLEtranger\|lib/civilite\"" -- 'scripts/test-*.ts' \| grep -v -- '-e2e.ts$'` | 21 |
| suites navigateur des écrans de la fusion | `git grep -lE "case-etranger\|siret-client\|tva-client\|code-service-client\|registre-sous\|au-registre\|fiche-du-registre\|À l'étranger" -- 'scripts/test-*-e2e.ts'`, plus celles de la reconnaissance, de la création et de la fiche d'un client | 12 |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| une seule borne de la référence (`referenceDuPrix`, 60) | `git grep -n "slice(0, 60)\|slice(0, 80)" -- src` : une ligne d'arrosage, une demande envoyée, pas un prix | `git grep -n 'referenceDuPrix(' -- src` : 8, le devis, la facture, les prix du fournisseur, la reprise | `test-prix-achat` (28), `test-facture-en-cases-db`, `test-migration-0277` et `0278` (rouges à 61), les 140 suites de la première passe |
| les migrations renumérotées (0277, 0278, 0279, 0280) | `git grep -h -o -E '0[0-9]{3}_[a-z0-9_]+\.sql' -- scripts src` contre `drizzle/` : 2 fichiers cités et absents, corrigés | `grep -n "readdirSync" scripts/run-migrations.ts` : il les suit par leur nom ; la base d'essai les a rejouées sans erreur | `test-numeros-migrations`, `test-migrations-sous-rls`, `test-plancher-du-retour`, `test-export-entreprise`, `test-fermeture-compte-db` |
| « Opérations », case obligatoire de la facture, dans le tableau de l'appli | `git grep -n 'referencesDuDevis\|referencesDeLaFacture' -- src` : les références de la forme Cause ont toutes leur donnée de case | `git grep -n 'situationDeLaPiece(\|obligatoires(' -- src` : 3 et 4 ; « Votre tableau », « L'allure », la photo | `test-tableau-en-cases` (28), `test-facture-en-cases-db` (rouge sans l'obligation, sans la référence), `test-reglages-du-papier`, `test-tableau-en-cases-db`, `test-tableau-en-cases-pdf`, `test-allure-photo-db` ; les suites navigateur plus bas |
| la case vide prise d'abord (`avecLesObligatoires`) | `git grep -n 'avecLesObligatoires(' -- src` : la même règle sert le devis (« Début des travaux »), un devis à cinq cases a toujours la place | `git grep -n 'avecLesObligatoires(' -- src` : les trois chemins, l'appli, « Comme le devis », la photo | `test-tableau-en-cases`, rouge sans la règle |
| « Date de l'opération » à la date des travaux | `grep -n "Date d'échéance\|Date des travaux" src/lib/tableau-en-cases.ts` : les règles de la facture relues, « Date d'échéance », « Date des travaux » avant « Date » | `git grep -n 'rangerLIntitule(' -- src` : la photo d'une facture | `test-tableau-en-cases`, rouge sans la règle ; un vrai modèle : pas vérifié ICI |
| la facture d'acompte lit la liste de la facture | `git grep -n '\["Date", jourNumerique' -- src/server/pdf` : 0 | `git grep -n 'composerFactureDAcomptePdf(' -- src` : la facture d'acompte née, son aperçu | `test-facture-pdf` (rouge sans le filtre), `test-facture-d-acompte-db`, `test-identite-entreprise`, `test-logo-a-sa-place-pdf` |
| `factureNeuve` à options, le bloc client avec « Lieu des travaux » de la session 7, `naitPayee` | `git grep -n 'sansLieuDesTravaux' -- src` : la forme Cause et la page en cases | `git grep -n 'factureNeuve(' -- scripts` : 9 suites navigateur ; tous les PDF | `test-facture-x-de-l-ecran-e2e`, `test-fiche-sans-pastille-e2e`, `test-facture-en-cases-e2e`, les suites PDF de la première passe |
| les renvois d'`ARCHITECTURE.md` | `git grep -n -E '§ ?78[0-7]\b'` dans la mémoire du dépôt, relus un à un | `git grep -l -E '§ ?78[0-7]\b'` : la mémoire du dépôt | `node scripts/verifier-memoire.mjs` (il ne lit pas les renvois : relus à la main) |
| l'identité commune sans les mentions de la facture (`identiteDeLEmetteur`, `emetteurDeLaFacture`, `identiteDuJour`) | `git grep -n -F 'emetteurDuJour(' -- src` : le retour de passage et l'exemple de facture lisent l'émetteur de la facture ; le retour ne fige que son nom, son adresse, son SIRET et ses moyens d'appel, l'exemple montre une facture | `git grep -n -F 'emetteurDeLaFacture(' -- src` : 3 ; `identiteDuJour(` : 1, le contrat | les 98 suites en base, vertes ; `test-migration-0264-base-habitee` et `test-facture-en-cases-db`, chacun rouge sous sa mutation ; `test-contrats-entretien-db` (un cas neuf sur les clés vraiment figées à l'envoi, rouge si l'identité reprend les mentions) |
| la capitale de l'article (`enCapitale`) | `npx tsx scripts/test-une-seule-capitale.ts` : 0 autre copie | `git grep -n 'articleDuPrix(' -- src` : la ligne de prix sous la dictée | `test-une-seule-capitale`, `test-prix-achat` (30), `test-vocabulaire-dictee` |
| fini, un chantier n'attend plus de jour (`estFini` dans `getPlanificationEtat`) | `git grep -n 'datePlanifiee)' -- src` : l'assistant (`lire-planning.ts`) et les demi-journées du planning (`PlanningClient.tsx`) le comptaient aussi, corrigés ; le serveur l'excluait déjà (`chantiersDemiJourneeAPlanifier`) | `git grep -n -F 'getPlanificationEtat(' -- src` : 6, le planning, l'assistant, l'envoi | `test-etat-envoi` (26, rouge sans la règle), `test-planning-repo` (un cas neuf en base : le planning, l'assistant et la reprise, rouge sous trois mutations), les 24 suites en base, les 86 suites navigateur |
| fini, plus aucune demi-journée à poser (`demiJourneesAPoser`) | `git grep -n -F 'demiJourneesAPoser(' -- src` : 1 appel, le planning | `git grep -n 'morceaux' src/app/planning/PlanningClient.tsx` : « Sans date », « Ajouter au jour » | `test-creneaux-chantier` (rouge sans la règle), les suites navigateur du planning |
| fini, sa reprise mène à sa facture (`lienDeReprise`) | `git grep -n 'ListeTermines' -- src/app/termines` : « Terminés » l'ouvrait déjà là | `git grep -n -F 'lienDeReprise(' -- src` : 2, l'accueil et `src/app/chantiers/[id]/page.tsx` | `test-reprendre-ou-il-en-etait` (rouge sans la règle), `test-planning-repo` (rouge si la fiche ne lit pas ses jalons) |
| l'exemple de facture lit `emetteurDuJour` | `git grep -n 'select(COLONNES_EMETTEUR)' -- src` : 1, la lecture de l'émetteur du jour | `git grep -n 'genererPdfFactureExemple(' -- src` : l'aperçu des Réglages | `test-facture-d-exemple-db` |
| la porte de la fiche lit « À l'étranger » (`completerSaFicheDeLaSaisie`) | `git grep -n -F 'casesDuClient(' -- src` : l'écran de création ne le lisait que pour un client venu de sa fiche, corrigé ; la reprise du registre ne lit que le n° TVA, que la case ne change pas | `git grep -n -F 'completerSaFicheDeLaSaisie(' -- src` : 3 portes, cinq chemins | `test-siret-du-client-db` (les cinq chemins, à l'étranger et en France ; rouge sans la règle), les 21 suites en base de la fusion |
| la reconnaissance porte « À l'étranger » (`ClientReconnu`, `clientsQuOnPeutReconnaitre`) | `git grep -n 'ClientReconnu' -- src` : l'écran de création seul le reçoit | `git grep -n -F 'clientsQuOnPeutReconnaitre(' -- src` : 5, dont les deux imports, qui ignorent la colonne de plus | `test-repartir-du-client-e2e` (rouge sans la correction), `test-client-reconnu-e2e`, `test-import-tableau-db`, `test-pieces-importees-db` |
| une seule lecture de la saisie (`ceQuiVaSurSaFiche`, descendue dans `src/lib`) | `git grep -n -F 'canalRetenu(' -- src` : 1, la règle ; `test-pas-de-doublon` : « Aucun doublon neuf » | `git grep -n -F 'ceQuiVaSurSaFiche(' -- src` : la création, « Facturer », la reprise | `test-siret-du-client-db`, `test-nouveau-chantier-action`, `test-saisie-fiche-client`, `test-devis-sans-client-e2e` |
| les écrans fusionnés (`SesCoordonnees.tsx`, `FormulaireNouveauChantier.tsx`, `nouveau/page.tsx`) | `git grep -n 'cases.siret &&' -- src/app` : la fiche et la création, chacune sa rangée | `npm run niveau` : `/chantiers/nouveau`, `/clients` | les 12 suites navigateur de la fusion (`npm run test:e2e -- --seulement`), puis `npx tsx scripts/verifier-ce-qui-a-bouge.ts` |
| la renumérotation des paragraphes | `git grep -c -E '§ ?78[34]\b'` contre `main`, fichier par fichier | `git grep -l -E '§ ?78[3-9]\b'` : la mémoire du dépôt et les documents de lot | `node scripts/verifier-memoire.mjs` : « cohérente » ; les récits de renumérotation relus à la main |

## La revue indépendante

Jouée trois fois par le skill `revue-des-oublis`, en lecture seule. Chaque
trouvaille a été relue dans le code avant d'être corrigée ou écartée.

**La première revue**, sur les cinq commits de la rencontre (`fdd93ec52`,
`0277963e8`, `404d27e21`, `951c4ece7`, `83408e0bb`), avant la batterie. La
première passe de 140 suites en base a trouvé la trouvaille 1 par elle-même
(138 vertes, les deux suites des migrations rouges).

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| les fichiers que lisent les suites des migrations renumérotées (`scripts/test-migration-0277-base-habitee.ts`) | elles lisent `0260_le_tableau_en_cases.sql` et `0273_la_facture_en_cases.sql`, que la renumérotation a retirés | vrai, corrigé : `scripts/test-migration-0277-base-habitee.ts:16`, `scripts/test-migration-0278-base-habitee.ts:18` ; vertes, puis rouges à la borne 61 |
| le document de la rencontre (`ls docs/lot-batterie-commune-*.md`) | pas de document de retour, pas de trace de la batterie | vrai : ce document, écrit après la revue (`docs/lot-batterie-commune-28-decembre.md`) |
| les règles des intitulés de la facture (`src/lib/tableau-en-cases.ts`, `REGLES`) | « Date de l'opération » tombait sur « Opérations », et la case aurait imprimé « Prestations de services » sous une date | vrai, corrigé : la règle de la date des travaux la prend (`src/lib/tableau-en-cases.ts`) ; `test-tableau-en-cases` rouge sans elle |
| la place d'une case qui s'impose (`avecLesObligatoires`, `src/lib/tableau-en-cases.ts`) | « Comme le devis » à six cases : « Opérations » prenait la case la plus large qui ne s'impose pas, même remplie, contre ce que le commentaire promettait | vrai, corrigé : la case vide d'abord ; un cas neuf dans `test-tableau-en-cases`, rouge sans la règle |
| le tableau de l'appli (`COLONNES_DE_L_APPLI`, `src/lib/tableau-en-cases.ts`) | « Opérations » y manquait : « Votre tableau » ne la montrait pas, la page l'ajoutait seule | vrai, corrigé : `COLONNES_DE_L_APPLI` ; `test-tableau-en-cases` rouge sans elle |
| les renvois au paragraphe de la session 8 (`git grep -n '§783' -- ARCHITECTURE.md docs`) | trois renvois disaient §783 pour lui, devenu §784 | vrai, corrigé dans `ARCHITECTURE.md` et `docs/lot-dictee-coupee-et-prix-sous-la-bonne-ligne.md`. Le message de `83408e0bb` disait « rien ne le citait ailleurs » : la recherche n'avait pas relu `ARCHITECTURE.md` lui-même |
| les renvois à la facture Cause (`git grep -n '§780' -- ARCHITECTURE.md docs`) | deux renvois disaient §780 pour elle (§783) | vrai, corrigé : `git grep -n '§780'` ne rend plus que les renvois de `main` ; le défaut venait de la branche de la session 7 |
| la mémoire du dépôt (`grep -n "Opérations" ARCHITECTURE.md CHANGELOG.md HANDOVER.md`) | « Opérations » absente de §787, de `CHANGELOG.md` et de `HANDOVER.md` | vrai, corrigé : trois lignes à §787, la tête de `HANDOVER.md`, l'entrée du jour |
| le document du lot 4 (`grep -n referenceAdmise docs/lot-la-facture-en-cases.md`) | il cite `referenceAdmise`, retirée, et des nombres que ses commandes ne redonnent plus | vrai, corrigé : la ligne dit sa fusion dans `referenceDuPrix` ; les inventaires disent qu'ils ont été tirés à sa livraison (`74d3e03`) |
| la facture d'acompte (`composerFactureDAcomptePdf`, `src/server/pdf/facture-pdf.ts`) | elle écrivait à la main sa liste de références, à côté de la liste unique | vrai, corrigé : elle lit `referencesDeLaFacture`, moins l'échéance et la date des travaux ; un cas neuf dans `test-facture-pdf`, rouge sans le filtre |
| les numéros des autres branches (`git ls-tree --name-only <branche> drizzle/`) | 0275 pris deux fois : `blissful-galileo` le tenait avant la session 7 ; §783 pris aussi par `festive-fermi` | vrai : 0275 et 0276 deviennent 0279 et 0280 (`git grep -n -E '\b027[56]\b' -- src scripts drizzle` : 0). §783 reste à la session 7 : l'autre branche renumérotera à sa fusion |
| ce qu'elle n'a pas pu vérifier | les suites (jouées ici, chiffres plus haut et plus bas) ; la migration 0260 chez toi (elle n'a jamais quitté ma branche) ; l'ordre d'arrivée des autres branches sur `main` | dit tel quel ; les suites, jouées ici (`npm run verifier:avant-livraison`) |

**La seconde revue**, sur les corrections de la batterie (`9ff280fd2`,
`157f67d8a`), avant de les dire finies.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| qui compte « sans date » hors de la règle (`git grep -n 'datePlanifiee)' -- src`) | l'assistant (`src/server/ai/tools/lire-planning.ts:22`) filtrait `!c.datePlanifiee` : un chantier fini, ou qui attend le client, lui était proposé | vrai, lu à la ligne 22 ; corrigé : `getPlanificationEtat(c) === "a_planifier"`. `test-planning-repo`, cas neuf, rouge sous la mutation |
| les demi-journées à poser (`src/app/planning/PlanningClient.tsx:463`) | un chantier daté, déclaré fini avant ses dernières demi-journées, les réclamait encore dans « Sans date » | vrai ; corrigé dans la règle, pas l'écran : `demiJourneesAPoser` rend 0 (`src/lib/creneaux-chantier.ts`). `test-creneaux-chantier` rouge sans elle |
| la reprise d'un chantier (`lienDeReprise`, `src/lib/chantier-etat.ts`) | fini sans date, avec un devis parti, il se reprenait par « Planifier le chantier », vers un planning qui ne le montre plus | vrai : `getChantierPourHub` ne lisait pas ses jalons (`src/server/repositories/chantiers.ts`). Corrigé : fini, il se reprend sur sa facture ; la fiche lit `termineAt` et `factureEnvoyeeAt`. `test-reprendre-ou-il-en-etait` et `test-planning-repo`, rouges sous leurs mutations |
| ce que la suite de la 0264 prouve (`scripts/test-migration-0264-base-habitee.ts`) | elle compare le SQL à la fonction, pas l'envoi réel | vrai ; un cas neuf dans `test-contrats-entretien-db` lit les clés de `en_tete_fige` après `envoyerContrat`, rouge si l'identité reprend les mentions |
| un chantier fini par une facture brouillon, en base (`scripts/test-planning-repo.ts`) | aucun cas sur une vraie base | vrai ; le cas neuf de `test-planning-repo` le pose en base, puis lit le planning, l'assistant et la reprise |
| les lectures de l'émetteur (`git grep -n 'select(COLONNES_EMETTEUR)' -- src`) | l'exemple de facture (`exempleAImprimer`, `src/server/repositories/factures.ts`) avait sa propre requête, à côté de `emetteurDuJour` | vrai : la variable n'y servait qu'à l'émetteur ; corrigé, `const identite = await emetteurDuJour(tx, entrepriseId)`. `test-facture-d-exemple-db` vert |
| les inventaires et les cassures des corrections (`docs/lot-batterie-commune-28-decembre.md`) | ni les appelants de `getPlanificationEtat`, `emetteurDuJour`, `emetteurDeLaFacture`, ni les écrans du planning et du contrat | vrai : les inventaires et le tableau des cassures plus haut, chacun avec sa commande (`git grep -n -F 'getPlanificationEtat(' -- src`, etc.) ; les écrans, par les 86 suites navigateur (`npm run test:e2e -- --seulement`) |
| les nombres du document (`git diff --name-only origin/main...HEAD \| wc -l`) | 318 fichiers, 76 commits, 13 lignes : ses commandes ne les redonnaient plus | vrai : recomptés au commit final par les mêmes commandes (`git rev-list origin/main..HEAD \| wc -l`), plus haut |
| la mémoire du dépôt (`grep -n "identiteDeLEmetteur" ARCHITECTURE.md`) | `ARCHITECTURE.md` disait le contrat figé « tel que la facture le fige », et le tableau des états ne disait pas où vit un chantier fini | vrai, corrigé : §785 (§783 avant la seconde fusion) dit l'identité commune et `emetteurDeLaFacture` ; le tableau de §456 a sa ligne `non_concerne` |
| le document de la session 7 (`grep -n identiteDeLEmetteur docs/lot-ce-que-vous-facturez.md`) | il citait `identiteDeLEmetteur` (`factures.ts:382`) pour ce que la facture fige | vrai, lu à `docs/lot-ce-que-vous-facturez.md:10` et `:131` : corrigé, et sa page refaite ; les inventaires d'origine gardent leur date |
| les commentaires qui citent l'émetteur (`grep -n emetteurDuJour src/server/repositories/passages-entretien.ts`) | le retour de passage disait lire l'émetteur « comme pour la facture et le contrat » | vrai, lu à la ligne 394 : corrigé, le contrat lit `identiteDuJour` |
| le filtre du serveur (`chantiersDemiJourneeAPlanifier`, `src/server/repositories/chantiers.ts`) | il ne regarde que `termineAt`, pas `factureEnvoyeeAt` | écarté : une facture née pose `termine_at` (`git grep -n 'termineAt: null' -- src` : 0, rien ne le remet à vide) ; les deux disent la même chose aujourd'hui, et la règle pure lit les deux |
| les déclarations des jalons de fin (`git grep -n 'termineAt?: Date' -- src/lib`) | déclarés trois fois : `JalonsDeRangement`, `EtatPourPlanification`, le paramètre d'`estFini` | vrai, corrigé : un seul type, `JalonsDeFin` (`git grep -n -w JalonsDeFin -- src` : une définition) |
| ce qu'elle n'a pas pu vérifier | les suites, les écrans | dit tel quel ; joués ici : les 24 suites en base, les 86 suites navigateur (`npm run test:e2e -- --seulement`) |

**La troisième revue**, sur la seconde fusion de `main` (`a77d7403b`), avant
de la dire finie.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| qui lit « À l'étranger » (`git grep -n aLEtranger -- src/app/chantiers/nouveau src/server/repositories/clients.ts`) | la porte le lit sur la fiche, l'écran de création seulement pour un client venu de sa fiche : reconnu en tapant son nom, sa case SIRET restait ouverte, et le serveur jetait ce qu'on y tapait | vrai, lu à `FormulaireNouveauChantier.tsx:397` : `ClientReconnu` porte la case (`src/server/repositories/clients.ts`), l'écran lit celle du client d'où il part ou qu'il reconnaît ; `test-repartir-du-client-e2e` rouge sans la correction |
| les chemins de la porte (`git grep -ln 'garderSurSaFicheAction\|reprendreChantierAction' -- scripts`) | un seul cas en base, la création venue de sa fiche, sur cinq chemins | vrai : `test-siret-du-client-db` joue les cinq (la création venue de sa fiche, la création retrouvée par son nom, « Facturer », la reprise avec et sans client), chacun à l'étranger et en France ; rouge sans la règle |
| la rangée des numéros des deux écrans (`grep -n 'cases.siret &&' src/app/chantiers/nouveau/FormulaireNouveauChantier.tsx`) | la création cache aussi le n° TVA d'une entreprise à l'étranger, contre « les mêmes cases que sa fiche » | vrai pour le commentaire, corrigé ; la rangée reste : la session 7 l'a laissée à ton choix (`scripts/test-repartir-du-client-e2e.ts`, « un écran à dessiner, s'il le veut ») |
| les nombres du document (`grep -n -E 'NB_\|A_REMPLIR' docs/lot-batterie-commune-28-decembre.md`) | six inventaires sans leur nombre | vrai : remplis au commit `477ff6f02` par leurs commandes |
| la fusion dans le document (`grep -n completerSaFiche docs/lot-batterie-commune-28-decembre.md`) | ni inventaire, ni cassure, ni suite jouée pour la résolution | vrai : les inventaires, le tableau des cassures et ce que la batterie dit de la fusion ; `grep -n completerSaFiche docs/lot-batterie-commune-28-decembre.md` les trouve |
| les renvois à `TODO.md` (`grep -n 'test-fiche-client-e2e' TODO.md`) | « `TODO.md:53` », devenu la ligne 61 par la fusion | vrai, lu à `TODO.md:61` : corrigé trois fois dans ce document |
| la mémoire de la règle (`grep -n étranger ARCHITECTURE.md CHANGELOG.md HANDOVER.md`) | `TODO.md`, le commentaire de `src/lib/civilite.ts` et §783 disaient la création sans « À l'étranger » | vrai, corrigé : les trois, l'entrée du jour et la tête de `HANDOVER.md` |
| le nombre des renvois renumérotés (`git diff a77d7403b^1 a77d7403b`) | « 63 » sans sa commande | vrai : remplacé par deux inventaires qui se rejouent, nos renvois (76) et ceux de `main`, fichier par fichier |
| les récits de renumérotation (`git diff --word-diff=plain d7ebb6d36 a77d7403b -- docs/lot-dictee-coupee-et-prix-sous-la-bonne-ligne.md`) | des numéros d'histoire décalés de deux, contre ce que ce document promet | vrai : `docs/lot-dictee-coupee-et-prix-sous-la-bonne-ligne.md` et `docs/lot-ce-que-vous-facturez.md` reprennent leurs numéros, le nouveau entre parenthèses |
| le calcul de la fiche dans la reprise (`src/app/chantiers/[id]/coordonnees/actions.ts`) | une copie de `ceQuiVaSurSaFiche` : l'e-mail, le canal, l'adresse | vrai, venu de `main` : la règle descend dans `src/lib/saisie-fiche-client.ts`, lue par les trois portes ; `docs/doublons-et-rustines.md` le range |
| les commentaires des fichiers résolus (`sed -n 320,345p src/app/chantiers/nouveau/actions.ts`) | deux commentaires posés au-dessus de la mauvaise fonction | vrai, venu de `main` : chacun au-dessus de la sienne (`chantierDuClientAFacturerAction`, `assurerChantier`) |
| ce qu'elle n'a pas pu vérifier | les suites, les écrans à 390 px, `tsc` et les gardes sur les fichiers résolus | dit tel quel ; joués ici : 21 suites en base, les suites navigateur de la fusion et de la correction, `npx tsc --noEmit`, les gardes d'écriture (`garde-tirets.mjs`, `garde-doublons.mjs`) |

## La batterie

`npm run verifier:avant-livraison`, jouée sur ton « oui » au commit `94961dcd3`
(les trois lots, `main` à `e810d1848`), en 1 h 47.

| Étape | Verdict |
|---|---|
| Types, lint, atelier, construction, mémoire du dépôt | verts (le lint avec ses avertissements habituels) |
| Fournisseurs d'IA | vert, sans clés (`SANS_CLES_IA`) |
| Suites base de données | 811 sur 813 : `test-migration-0264-base-habitee`, `test-une-seule-capitale` |
| Données de démonstration | vert |
| Suites navigateur | 286 sur 287 : `test-bloquer-sans-devis-e2e`, « un chantier qui attend, venu d'un devis parti » |
| Connexion derrière un proxy | vert |

**Les trois rouges, chacun venu de la rencontre des lots, et sa racine :**

1. `test-migration-0264-base-habitee` : la 0264 de `main` fige l'en-tête du
   contrat d'entretien en SQL ; la session 7 avait ajouté à l'émetteur ses deux
   mentions de facture, que le contrat aurait figées aussi. La liste commune ne
   les porte plus (`identiteDeLEmetteur`) ; la facture les ajoute
   (`emetteurDeLaFacture`) ; le contrat lit l'identité seule (`identiteDuJour`).
   Vert, et rouge sous chacune des deux mutations.
2. `test-une-seule-capitale` : la session 8 écrivait la capitale de l'article à
   la main (`src/lib/prix-achat.ts:365`) ; `enCapitale` la fait. Vert, avec
   `test-prix-achat` (30) et `test-vocabulaire-dictee`.
3. `test-bloquer-sans-devis-e2e` : vert seul, rouge seulement derrière les 35
   suites qui le précèdent. L'une d'elles (`test-acompte-coche-e2e`) laisse un
   chantier terminé, sans date, dont le devis est parti. La règle du planning
   l'offrait à « En attente d'un jour » ; posé sur un jour à venir, le
   calendrier ne le peignait plus, rangé parmi les terminés. Un chantier fini
   n'attend plus de jour (`estFini`). Rejoué derrière les 35, vert ; puis 103
   suites navigateur (les 36 dans leur ordre, et chaque suite du planning) : 102
   vertes, le rouge restant est celui, préexistant, de la fiche client.

Les corrections de la seconde revue se sont jouées ensuite : 24 suites en base
sur 24, et 86 suites navigateur sur 86.

La seconde fusion de `main`, puis les corrections de la troisième revue : 20
suites en base sur 20 sur la fusion, puis 21 sur 21 avec les corrections ; 12
suites navigateur sur 12 sur la fusion ; `test-repartir-du-client-e2e` et
`test-client-reconnu-e2e` verts avec la correction, rouges sans elle (le cas
du client reconnu). Le planning regardé à l'écran (`npm run voir -- /planning`) :
il s'ouvre, « 1 client sans date, 1 en attente du client » ; la seule alerte
du serveur de développement est celle de React sur `eval`, qu'il ne fait
qu'en développement. Le diff depuis la batterie est mesuré par
`npx tsx scripts/verifier-ce-qui-a-bouge.ts` avant la poussée : **refusé**, « ce que le lot a changé atteint le niveau 3 » (un rayon de 188 points d'entrée depuis le commit de la batterie, `94961dcd3`). Après les corrections de la troisième revue, 10 suites navigateur sur 10 : la création, la reprise d'un chantier sans client, la fiche d'un client, le registre, l'étranger. Le garde-fou a donc demandé une nouvelle batterie, jouée sur ton « oui ».

**La seconde batterie**, au commit `c73e0119e`. Une première tentative n'a rien mesuré : le conteneur a redémarré pendant l'attente, et PostgreSQL ne s'est pas relancé (« La base d'essai est INJOIGNABLE », `connect ECONNREFUSED 127.0.0.1:5432`). La base remontée (`source scripts/monter-base-locale.sh`), la batterie a été rejouée entière (`npm run verifier:avant-livraison -- --forcer`), le verdict avorté ne comptant que des rouges de base absente : **verte**, les dix étapes, 815 suites en base sur 815, 288 suites navigateur sur 288, et la connexion derrière un proxy. Le rouge intermittent de la fiche client n'y est pas revenu.

## Ce qui reste ouvert

- **Sur un vrai modèle, pas vérifiable ICI** : la photo d'une facture ou d'un
  devis en cases (`npx tsx scripts/eprouver-tableau-de-la-photo.mts`), et les
  deux épreuves de la session 8 contre OpenAI (`scripts/eprouver-*.mts`). À
  jouer sur ton espace.
- **Le n° TVA seul d'une entreprise à l'étranger, à la création** : à toi de dire si tu le veux là aussi (à dessiner), `TODO.md` le garde.
- **L'écran blanc au toucher pendant le préchargement** (`TODO.md:61`) : un lot
  à lui, qui touche toute la navigation.
- **Les deux branches actives** qui tiennent un numéro voisin : `festive-fermi`
  (0274, §783) renumérote son paragraphe à sa fusion ; `blissful-galileo` garde
  0275, qui est maintenant libre sur `main`.
- **Ce que les trois lots laissent ouvert**, inchangé : les questions de la
  session 7 à sa comptable (`docs/lot-ce-que-vous-facturez.md`), les planches
  qui attendent ton choix (`TODO.md`).

## La mesure

- trouvé par la revue : 35 (11 par la première, 13 par la seconde, dont 12 vraies, 11 par la troisième, toutes vraies)
- trouvé par le patron après livraison : 0
