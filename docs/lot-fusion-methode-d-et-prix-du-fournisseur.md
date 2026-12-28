# La méthode des taux et les prix du fournisseur, une seule batterie (28 décembre 2026)

## La demande

> Prend la session 6 avec toi et joue une seul batterie pour vous deux
>
> Vérifie qu'il n'y a pas de doublon pas de rustine tout soit corriger à la racine
> Je veux des teste en base réel pour vérifier avec plusieurs situation que tout fonctionne et rien n'ai passer ailleurs
> Corrige à chaque problème et revérifie que ça fonctionne

Puis, pendant la fusion :

> Fini ta fusion et ensuite ne lance rien et explique moi la phrase À est ce qu'il faut la rajouter avant de jouer la batterie ?

> Franchement, ajouter une phrase, ça coûte rien, non? Et puis si c'est pour qu'elle comprenne mieux, je sais pas, toi tu penses que ça sert à rien?

> Ok

Ce « Ok » répondait à : « J'ajoute ces mots sur la ligne de la facture
d'acompte dans l'Excel, puis je commence les quatre étapes ? » La session 6
est « 6.Scan d'étiquette fournisseur Fotinia », branche
`claude/blissful-galileo-6y17q0` (8b5c6382f), deux lots : l'étiquette du
fournisseur et le devis retiré (`docs/lot-etiquette-du-fournisseur.md`), puis
les gestes des prix (`docs/lot-gestes-des-prix-du-fournisseur.md`). La
méthode des taux : `docs/lot-tva-methode-d.md` et
`docs/lot-dossier-dit-la-methode.md`.

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| une seule branche pour les deux lots | **fait** | `claude/eager-thompson-3pcx0j` : `origin/main` (670d1d556) fusionné, puis `origin/claude/blissful-galileo-6y17q0` (8b5c6382f) ; la session 6 ne pousse rien en attendant (son message du 28 décembre) |
| la migration du devis retiré | **renommée 0272, puis 0273** | la branche `claude/relaxed-noether-61oz7k` porte une autre 0262 (`git ls-tree --name-only origin/claude/relaxed-noether-61oz7k drizzle/`) : la seconde arrivée sur `main` aurait fait rougir `scripts/test-numeros-migrations.ts`. Puis, avant la batterie, `main` a pris 0272 (`drizzle/0272_verrou_des_entreprises_allume.sql`, le second temps du verrou) : la nôtre passe à 0273, sur les seules lignes que ces lots ajoutent (32 mentions, dans 10 fichiers). Elle n'est passée sur aucune base suivie (son espace ne suit que `main`) |
| les paragraphes d'`ARCHITECTURE.md` | **renumérotés** | `main` garde sa place (§776 à §779) ; la méthode des taux devient §780, la session 6 §781 et §782 ; chaque renvoi écrit par l'un des deux lots suit (`CLAUDE.md` §6) |
| un script de planche de `main` qui appelait l'ancien calcul de l'acompte | **corrigé** | `appli/scripts/facture-d-acompte-pour-tous/figer.mts` : `npx tsc --noEmit` y trouvait 5 erreurs après la fusion ; il lit désormais la méthode de son entreprise (`methodeDesTauxDe`) et passe l'acompte figé, comme l'appli (`src/server/repositories/paiements-facture.ts:1074`, `src/server/repositories/factures-d-acompte.ts:122`) |
| la phrase A dans l'Excel | **faite sur la ligne de la facture d'acompte** | `src/lib/excel-du-dossier.ts` : « Facture d'acompte, devis DEV-12. D'abord la part au taux le plus haut », seulement quand elle a payé ainsi ; les mots sont ceux de la phrase du PDF, écrits une fois (`D_ABORD_LE_PLUS_HAUT`, `src/lib/dossier-du-comptable.ts`) |
| pas de doublon, pas de rustine, la racine | **fait** : 29 trouvailles des deux revues, 26 corrigées, 3 écartées avec leur raison | « La revue indépendante » ; les gardes du dépôt, « Les contrôles » |
| des tests en base réelle, plusieurs situations | **fait** : six situations de la ligne de l'Excel, l'étiquette dont l'ancien prix part sans hasard, sous `atlas_app` | `scripts/test-methode-des-taux-db.ts`, `scripts/test-gestes-des-prix-db.ts` ; chaque cas neuf vu rouge sur l'état d'avant |
| une seule batterie pour les deux | **jouée** : un rouge, venu du lot, corrigé ; la correction étant de niveau 3, une seconde batterie sur son « oui », verte au rattrapage ; **sur `main`** | « La batterie » |

## Ce que la correction a supprimé

- `drizzle/0262_un_devis_retire_emporte_ses_prix.sql` et
  `scripts/test-migration-0262-base-habitee.ts` : renommés, pas recopiés.
- Dans `figer.mts`, l'appel à deux arguments de `partsDeLAcompte` et celui de
  `lignesDeLaFactureDAcompte` par le numéro du devis : la signature de la
  méthode des taux les avait retirés de `src/`.
- Dans `phraseDeLaMethode`, les mots « d'abord la part au taux le plus haut »
  écrits deux fois en dur : ils viennent de `D_ABORD_LE_PLUS_HAUT`, que
  l'Excel lit aussi.
- Les largeurs fixes des colonnes de l'Excel (`src/lib/xlsx.ts`) : remplacées
  par `largeurDeLaColonne`.
- Dans les trois suites en base des deux lots, leurs portes sous la RLS
  écrites à la main (BEGIN, `set_config`, COMMIT) : elles passent par
  `sousSonContexte`.
- Par la seconde revue, dans le lot de la session 6 : le refus « Réessayez »
  de `ajouterLEtiquetteAction` quand rien ne s'ajoutait (il compensait
  `prendreLesLignes`, corrigé) ; trois écritures de « retirer l'ancien, poser
  le nouveau » (une seule, `remplacerDans`) ; le second bouton « Retirer »
  (`BoutonRetirer`) ; la branche à un prix du retrait (`retirerEnsemble`
  seul) ; les trois listes de fichiers acceptés (`DEVIS_RECU`,
  `DOCUMENT_RECU`) ; les bornes à 60 et 160 caractères recopiées
  (`referenceDuPrix`, `nomDuPrix`) ; « fournisseur » et « pièce » décidés dans
  l'écran ; 5, 10 et 15 en dur ; le pluriel écrit à la main ; le calcul de la
  hausse propre au serveur (`prixAugmente` et `sourceDeLaHausse` n'y sont plus
  appelés : il écrit `apresLaHausse`) ; l'import de `tauxLisible` dans la
  feuille ; le nettoyage recopié dans `document-vehicule-lu.ts` et
  `ticket-imprime.ts` (`champDuModele`).
- Dans la fiche `fournisseur-prix` du mode d'emploi, deux preuves qui ne
  vivaient plus dans l'écran (« La batterie »).

## Ce qui a été fait autrement, ou refusé, et pourquoi

- **La phrase A n'est pas en tête de l'onglet Ventes**, comme au PDF : la
  première ligne porte les titres, figés et filtrés (`src/lib/xlsx.ts:29`), et
  les totaux se calculent à partir de la ligne 2 ; une phrase au-dessus
  casserait le tri, le filtre et l'import chez sa comptable. Elle va sur la
  ligne de la facture d'acompte, la seule de l'Excel dont la TVA montre la
  méthode : l'onglet Banque ne porte que le TTC (`src/lib/excel-du-dossier.ts`,
  `banque`). Il l'a acceptée ainsi (« Ok »).
- **La migration de la méthode des taux garde 0268**, sous les 0269 à 0272 de
  `main` : aucun autre fichier ne porte ce numéro
  (`git ls-tree --name-only <branche> drizzle/` sur chaque branche distante),
  et `scripts/run-migrations.ts` suit chaque migration par son nom ; aucune
  des trois ne touche ce qu'elle ajoute (`grep -c "methode_des_taux"
  drizzle/0269_*.sql drizzle/0270_*.sql drizzle/0271_*.sql
  drizzle/0272_verrou_*.sql` : 0, 0, 0, 0 ; 0270 ajoute une autre colonne à
  `entreprises`, `metier`).
- **Ses questions 1, 2 et 4 de la session 6** (un prix changé qui reste au
  retrait de son devis ; les vieilles phrases à date doublée ; la visite
  guidée) restent à lui : rien n'y a été touché.

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers de la session 6 | `git diff --name-only $(git merge-base origin/main origin/claude/blissful-galileo-6y17q0) origin/claude/blissful-galileo-6y17q0` | 91 |
| fichiers de la méthode des taux | `git diff --name-only $(git merge-base origin/main ab9889a1e) ab9889a1e` | 64 |
| fichiers de code que plus d'un des trois côtés touche | `comm -12` des listes ci-dessus et de `git diff --name-only <base> origin/main`, sans `.md` ni `.html` | 7 : `src/lib/annulations-au-registre.ts` et `src/server/db/schema.ts` (les deux lots) ; `src/app/catalogue/CatalogueClient.tsx`, `src/app/reglages/prix/GrillesPrixClient.tsx`, `src/lib/contrats-entretien.ts`, `src/server/repositories/donnees-client.ts` (la session 6 et `main`) ; `src/app/reglages/identite/page.tsx` (la méthode et `main`) |
| conflits de la fusion | `git diff --name-only --diff-filter=U`, à chaque fusion | 2 avec `main` (`ARCHITECTURE.md`, `CHANGELOG.md`) ; 4 avec la session 6 (`ARCHITECTURE.md`, `CHANGELOG.md`, `TODO.md`, `src/lib/contrats-entretien.ts`, un import de chaque côté, gardés tous deux) |
| numéros de migration au-dessus de 0261, par branche | `for b in $(git branch -r --sort=-committerdate \| head -15); do git ls-tree --name-only $b drizzle/ \| grep -E "/02(6[2-9]\|7[0-9])_"; done` | 2 numéros neufs de ces deux lots (0262 de la session 6, 0268 de la méthode) ; 1 en double : la 0262 de `relaxed-noether-61oz7k` ; aucune 0272 ce jour-là. Rejouée avant la batterie (`git ls-tree --name-only origin/main drizzle/ \| grep -E "/027[0-9]_"`) : `main` porte 0270, 0271 et 0272 ; la nôtre devient 0273 |
| lignes du lot de la session 6 qui citaient 0262 | `git diff -U0 $B6 origin/claude/blissful-galileo-6y17q0 -- . ':!*.html' ':!src/lib/numero-telephone.ts' \| grep '^+' \| grep -v '^+++' \| grep -c 0262`, où `B6=$(git merge-base origin/main origin/claude/blissful-galileo-6y17q0)` | 24, dans 10 fichiers ; 31 avec les pages `.html`, refaites par `node scripts/md-en-page.mjs` (trouvé par la revue : elles disaient encore 0262) |
| renvois aux paragraphes renumérotés | `git diff -U0 $B6 origin/claude/blissful-galileo-6y17q0 -- . ':!*.html' \| grep '^+' \| grep -v '^+++' \| grep -c '§77[3-6]'`, puis la même avec `BM=$(git merge-base origin/main ab9889a1e)` et `ab9889a1e` | 14 lignes de la session 6 (§773 et §774), 5 lignes de la méthode (6 renvois à §776) ; chacun relu : ceux qui restent dans l'arbre (`git grep -n "§77[3-6]"` sur les fichiers des deux lots) visent les paragraphes de `main` du même numéro (les travaux à faire, l'hivernage) |
| appelants du calcul de l'acompte hors de `src/` | `git grep -n "partsDeLAcompte(\|lignesDeLaFactureDAcompte(\|totauxDeLaFactureDAcompte(" -- . ':!src'` | 3 fichiers : `figer.mts` (cassé, corrigé), `scripts/test-exigibilite-tva.ts` et `scripts/test-methode-des-taux.ts` (à jour) |
| appelants de `feuillesDuDossier` | `git grep -n "feuillesDuDossier(" -- src scripts appli` | 9 appels dans 4 fichiers : le serveur, 2 suites, 1 planche |
| suites pures qui importent un module touché par l'un des deux lots | `M=$(git diff --name-only $(git merge-base origin/main HEAD) HEAD -- 'src/lib/*.ts' 'src/server/**/*.ts' \| grep -vE "schema\.ts$\|euros\.ts$" \| sed 's#^src/##; s#\.ts$##' \| paste -sd'\|')` (34 modules ; `schema` et `euros`, que tout importe, retirés), puis `ls scripts/test-*.ts \| grep -vE -- "-db\.ts$\|-e2e\.ts$" \| xargs grep -lE "(src\|@)/($M)\""` | 57 |
| suites en base des points de rencontre et des deux lots | `ls scripts/test-*-db.ts \| xargs grep -lE "(src\|@)/(lib/prix-achat\|server/repositories/fournisseurs-partenaires\|server/repositories/lignes-prix\|server/repositories/donnees-client\|lib/contrats-entretien\|lib/annulations-au-registre\|lib/import-tarifs\|lib/devis-fournisseur-lu\|lib/hausse-du-devis\|lib/achat-tva\|lib/excel-du-dossier)\""`, plus les 8 que nomment les documents de la session 6 (`test-devis-prix-achat-db`, `test-devis-retire-emporte-ses-prix-db`, `test-gestes-des-prix-db`, `test-grand-ticket-db`, `test-import-tarifs-db`, `test-liens-dans-l-entreprise-db`, `test-reprise-du-devis-db`, `test-sans-banque-la-suite-db`), `test-migration-0273-base-habitee.ts` et `test-methode-des-taux-db.ts`, `sort -u` | 93 |
| suites navigateur des deux lots | les 8 que nomment les documents de la session 6, `test-methode-des-taux-e2e` et `test-dossiers-comptables-e2e`, plus `grep -lE "feuille-remise\|feuille-tva\|feuille-acompte\|feuille-du-taux\|feuille-hausse\|feuille-du-prix\|feuille-etiquette" scripts/*-e2e.ts` et `grep -l "reglages/fournisseurs\|termines/comptable/apercu\|reglages/identite" scripts/*-e2e.ts`, `sort -u` | 32 |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| la migration 0262 renommée 0272, puis 0273 | `git grep -n "0262" -- . ':!*.html'` : ne restent que l'indicatif de La Réunion, l'histoire des lots d'avant et la 0262 de `relaxed-noether-61oz7k` (`docs/lot-planche-tva-d-une-vente.md:33`) | `scripts/run-migrations.ts` l'applique par son nom : `source scripts/monter-base-locale.sh` a appliqué 4 migrations sur la base d'essai, 0268 et 0272 comprises | `npx tsx scripts/test-numeros-migrations.ts` (4 sur 4) ; `npx tsx scripts/test-migration-0272-base-habitee.ts` (voir « Les contrôles ») |
| `figer.mts` sur le calcul de l'acompte de la méthode | `git grep -n "partsDeLAcompte(\|lignesDeLaFactureDAcompte(" -- . ':!src'` : les deux suites étaient à jour | `git grep -ln "facture-d-acompte-pour-tous/figer" -- .` : rien ne l'appelle ; il ne sert qu'à refaire la planche de la facture d'acompte pour tous | `npx tsc --noEmit` : 0 erreur ; le script lui-même : **pas joué** (il lance l'appli et le navigateur pour refaire les images d'une planche déjà publiée) |
| la ligne de la facture d'acompte de l'Excel (`src/lib/excel-du-dossier.ts`) | `grep -n "Facture d'acompte, devis\|D_ABORD_LE_PLUS_HAUT" src/lib/excel-du-dossier.ts` : c'est la seule ligne de l'Excel qui montre la méthode ; le FEC non (`src/lib/fec-import.ts:463`, voir « La revue indépendante ») | `git grep -n "feuillesDuDossier(" -- src scripts appli` : le dossier rangé, l'aperçu, le .zip (inventaire) | `npx tsx scripts/test-dossier-trois-fichiers.ts` (33, dont le cas neuf, vu rouge la règle retirée) ; `npx tsx scripts/test-methode-des-taux-db.ts` (l'Excel du dossier rangé, aux deux méthodes ; vu rouge les mots mis sur toute facture d'acompte) |
| `D_ABORD_LE_PLUS_HAUT`, les mots de la phrase écrits une fois | `git grep -n "d'abord la part au taux le plus haut" -- src` : la constante seule | `git grep -n "D_ABORD_LE_PLUS_HAUT" -- src` : `phraseDeLaMethode` et `feuillesDuDossier` | `npx tsx scripts/test-methode-des-taux.ts` (la phrase, mot pour mot) |
| `ARCHITECTURE.md` renuméroté | `git grep -n "§77[3-6]\|§78[0-2]"` : chaque renvoi relu | `node scripts/verifier-memoire.mjs` | `node scripts/verifier-memoire.mjs` : « Mémoire du dépôt cohérente » ; `npx tsx scripts/test-todo-sans-titre-menteur.ts` : vert |
| les sept fichiers que deux côtés touchent | les deux versions de chacun lues (`git diff <base> <côté> -- <fichier>`) : la session 6 retire `mx-0!` là où `main` pose `styleTitreDePaquet`, et déplace `deOuD` vers `src/lib/accord.ts` là où `main` ajoute `jourIso` | `npx tsc --noEmit` | les 93 suites en base et les 57 pures (`scripts/jouer.sh`, voir « Les contrôles »), dont `npx tsx scripts/test-contrats-entretien-db.ts` et `npx tsx scripts/test-coordonnee-de-cet-envoi-db.ts` (l’effacement d’un client, `effacerClient`) ; les écrans du catalogue et des grilles : pas vérifié avant la batterie, qui joue leurs suites navigateur |
| la largeur des colonnes de l'Excel (`largeurDeLaColonne`, `src/lib/xlsx.ts`) | `grep -n wrapText src/lib/xlsx.ts` : rien ; chaque colonne avait sa largeur fixe, quelle que soit la longueur de ses textes (un nom de client long était coupé de même) | `git grep -n "ecrireClasseur(" -- src scripts appli` : le seul appelant est `src/server/dossier-comptable.ts:349` (l'Excel du dossier) ; l'aperçu (`ApercuDuDossier.tsx`) peint les feuilles sans leurs largeurs | `npx tsx scripts/test-dossier-trois-fichiers.ts` (34, dont la largeur lue dans le fichier écrit, vue rouge les largeurs remises fixes) ; `npx tsx scripts/test-classeur-bombe.ts` (0 échec) ; l'affichage dans un tableur : **pas vérifiable ici** (aucun tableur) |
| les trois aides des suites passées par `sousSonContexte` (`scripts/_sous-son-contexte.ts`) | `comm -13` des suites qui posent `set_config('app.entreprise_id', $1, true)` sur `origin/main` et ici : ces trois fichiers seuls sont neufs | `git grep -ln "sousSonContexte" -- scripts` : 12 suites, dont ces trois ; la porte elle-même n'a pas changé | `npx tsx scripts/test-methode-des-taux-db.ts` (28 ✓, 0 échec) ; `npx tsx scripts/test-devis-retire-emporte-ses-prix-db.ts` (12) ; `npx tsx scripts/test-gestes-des-prix-db.ts` (25) |
| quatre situations de plus pour la ligne de l'Excel (`scripts/test-methode-des-taux-db.ts`) | `grep -n "lignesDeLExcel(" scripts/test-methode-des-taux-db.ts` : deux cas avant, tous deux aux encaissements et à un seul taux payé ; ajoutés : aux débits, un acompte à cheval sur 20 % et 10 %, un devis à un seul taux, le réglage remis à proportion après l'acompte | `git grep -ln "test-methode-des-taux-db" -- scripts package.json` : nommée par deux commentaires (`scripts/test-methode-des-taux.ts:121`, `scripts/test-methode-des-taux-e2e.ts:38`) ; aucun code ne l'appelle | `npx tsx scripts/test-methode-des-taux-db.ts` : 28 ✓, 0 échec ; un premier rouge venait de la suite (l'Excel range ses colonnes de TVA du plus bas au plus haut), pas du code |
| l'onglet Excel de l'aperçu (`/termines/comptable/apercu`) | l'aperçu peint `r.dossier.feuilles` (`apercu/page.tsx:46`) : il montre la ligne telle qu'elle est écrite | `scripts/test-methode-des-taux-e2e.ts` : il ouvre l'aperçu, touche « Excel » et lit la ligne de sa facture d'acompte | `npm run test:e2e -- --seulement "test-methode-des-taux-e2e"` (dans les 32) : 7 réussis, 0 échoué, dont « l'aperçu du dossier, onglet Excel » |
| `nomDuPrix` et `referenceDuPrix` (`src/lib/prix-achat.ts`), sur `champDuModele` ; `nomDuPrix` rend `null` sans nom | `git grep -n "trim().slice(0, 60)" -- src/app/reglages/fournisseurs` : plus rien | `git grep -n "nomDuPrix(\|referenceDuPrix(" -- src` : 10 appels (les actions, le devis lu, l'étiquette), qui refusent chacun un nom vide (`if (!nom)`) | `test-etiquette-lue.ts` (0 échec), `test-devis-fournisseur-lu.ts`, `test-gestes-des-prix-db.ts` (26), `test-devis-prix-achat-db.ts` (8) |
| `champDuModele` dans `document-vehicule-lu.ts` et `ticket-imprime.ts` | les cinq copies qui ne font que `trim`, gardées (« La revue indépendante », 10) | `git grep -ln "document-vehicule-lu\"\|ticket-imprime\"" -- src scripts` : la lecture d'un papier de véhicule, celle d'un ticket, et ce qui montre ses lignes | `npx tsx scripts/test-vehicules.ts` (46 vertes) ; `npx tsx scripts/test-ticket-imprime.ts` (8) |
| `LectureDeLaCase` (`{ valeur }`) et `chiffreLisible` dans la feuille | `git grep -n "lire={(saisie" -- src` : la feuille de l'acompte (`DevisCompletClient.tsx`) écrivait aussi `{ taux }`, renommé | `git grep -ln "FeuilleDuTaux" -- src` : le devis (acompte, remise), la TVA, la remise, la fiche du fournisseur | `npx tsx scripts/test-feuilles-du-taux.ts` (0 échec) ; les suites navigateur des feuilles : voir « Les contrôles » |
| `remplacerDans`, `augmenterLesPrix(…, taux, jour)` par `apresLaHausse`, et `prendreLesLignes` qui ajoute quand l'ancien est parti | `git grep -n "augmenterLesPrix(" -- src scripts` : l'action seule | `git grep -n "remplacerDans(\|prendreLesLignes(" -- src` : 10 lignes, le dépôt et les actions de la fiche (prendre un devis, une étiquette, changer, augmenter) | `test-gestes-des-prix-db.ts` : 26, dont le cas neuf ; remis à l'ancien comptage, il rougit (24 sur 26 : le cas neuf et celui de la course), restauré par `cmp` ; `test-devis-retire-emporte-ses-prix-db.ts` (12) |
| `BoutonRetirer`, éteint pendant une hausse, sous un prix et sous un devis | les autres gestes sur les prix s'éteignaient déjà (`grep -n "hausseEnCours" src/app/reglages/fournisseurs/FournisseursPartenaires.tsx`) | `git grep -n "BoutonRetirer" -- src` : 3 lignes, toutes dans la fiche du fournisseur | `scripts/test-gestes-des-prix-e2e.ts` (le devis éteint pendant la hausse, rallumé après) : voir « Les contrôles » |

## La revue indépendante

Deux revues en lecture seule. La première : le skill `revue-des-oublis` sur le
diff `git diff $(git merge-base origin/main HEAD)` et les trois sections
ci-dessus. La seconde : un agent chargé des trois gros fichiers de la session 6
que la première n'avait pas lus ligne à ligne, et des fonctions neuves de
`src/lib` (voir plus bas).

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| la cellule écrite, sa largeur et sa voisine (`sed -n '88p;97,99p' src/lib/excel-du-dossier.ts`, `grep -n wrapText src/lib/xlsx.ts`) | 1. les mots (74 caractères) dans une colonne de 26, à côté du 4191 : coupés à l'écran, et les tests ne lisaient que la valeur | vrai ; corrigé à la racine, dans l'écrivain du classeur : `largeurDeLaColonne` (`src/lib/xlsx.ts`), une colonne prend le plus long de ses textes, entre sa largeur et 100. Le test lit la largeur dans le fichier écrit (`xl/worksheets/sheet1.xml`), vu rouge les largeurs remises fixes (`npx tsx scripts/test-dossier-trois-fichiers.ts` : 33 sur 34), puis 34 sur 34 |
| les suites qui posent `set_config('app.entreprise_id', $1, true)` sur `origin/main` et ici (`comm -13`) | 2. trois copies de la porte commune `sousSonContexte` (`scripts/_sous-son-contexte.ts:15`), dont une sans `ROLLBACK` | vrai ; corrigé : `scripts/test-methode-des-taux-db.ts:58`, `scripts/test-devis-retire-emporte-ses-prix-db.ts:52` et `scripts/test-gestes-des-prix-db.ts:67` passent par elle, le `ROLLBACK` vient avec ; les trois suites rejouées vertes (28, 12, 25) |
| `grep -c 0273 docs/lot-etiquette-du-fournisseur.html docs/lot-gestes-des-prix-du-fournisseur.html` (0272 ce jour-là) | 3. les pages des deux lots disaient encore 0262 | vrai ; corrigé : `node scripts/md-en-page.mjs` sur les deux ; `grep -c 0272` rend 7 et 1, `grep -c "0262_un_devis"` rend 0 |
| `npm run niveau` (écrans atteints) face aux inventaires | 4. l'onglet Excel de l'aperçu (`/termines/comptable/apercu`) n'était ni regardé ni dit « pas vérifiable » | vrai ; corrigé par sa porte d'entrée : `scripts/test-methode-des-taux-e2e.ts` ouvre l'aperçu, touche « Excel » et lit la ligne de sa facture d'acompte (voir « Les contrôles ») |
| `grep -n "lignesDeLExcel(" scripts/test-methode-des-taux-db.ts` | 5. deux situations seulement pour la ligne de l'Excel | vrai ; corrigé : quatre de plus dans `scripts/test-methode-des-taux-db.ts` (aux débits ; 1 000 € à cheval sur 20 % et 10 % ; un devis à un seul taux, ni mots ni phrase ; le réglage remis à proportion après l'acompte, la ligne garde ce qui a été figé) : 28 ✓, 0 échec |
| `sed -n '45224p' ARCHITECTURE.md`, `CHANGELOG.md`, `TODO.md`, `docs/lot-dossier-dit-la-methode.md:52` | 6. la mémoire ne disait ni la ligne de l'Excel ni la batterie commune | vrai ; corrigé : une ligne au tableau de §780 (`ARCHITECTURE.md`), une entrée sous `## 2026-12-28` (`CHANGELOG.md`), les sections des deux lots de `TODO.md` (une seule batterie), et le point de `docs/lot-dossier-dit-la-methode.md` « repris le 28 décembre 2026 sur sa réponse « Ok » » ; `node scripts/verifier-memoire.mjs` : cohérente |
| chaque commande des inventaires, rejouée (`git diff -U0 $B6 origin/claude/blissful-galileo-6y17q0 -- . ':!*.html' \| grep -c '§77[3-6]'`, les deux `grep -lE` des suites) | 7. renvois 14 et 5 (pas 15 et 4) ; deux commandes à trou ; un `grep` qui ne rendait plus rien | vrai ; corrigé dans « Les inventaires » : les commandes écrites entières ; rejouées, elles rendent 57 et 93 suites, les mêmes que celles jouées (`comm -3` vide) ; les renvois restants relus un à un, ils visent les paragraphes de `main` |
| `sed -n '455,465p' src/lib/fec-import.ts` | 8. le FEC ne dit rien de la méthode | écarté : le FEC est le fichier que lit son logiciel (format de l'article A47 A-1 du livre des procédures fiscales). Chaque taux y a déjà sa ligne de TVA, à son compte, et `libelleDuReglement` (`src/lib/fec-import.ts:463`) décrit l'écriture, pas la règle. L'explication part dans le même dossier, au registre du PDF. Son « Ok » visait l'Excel. Le FEC aussi : à lui, dans « Ce qui reste ouvert » |
| `sed -n '97p' src/lib/excel-du-dossier.ts` ; `grep -n "async function tvaAuJourRecu" src/server/repositories/paiements-facture.ts` | 9. un commentaire qui dit un cas (« toute sa TVA à 20 % »), un autre qui nomme `tvaDeLAcompte` au lieu de `tvaAuJourRecu` | vrai ; corrigés : `src/lib/excel-du-dossier.ts:97` dit la règle, `appli/scripts/facture-d-acompte-pour-tous/figer.mts:128` nomme `tvaAuJourRecu` (`paiements-facture.ts:1053`) |
| ce qu'elle n'a pas pu vérifier | l'affichage réel de la cellule dans un tableur, la liste des conflits (il faudrait refaire la fusion), les suites (lecture seule), une base déjà passée par l'ancien nom `0262_un_devis_retire_emporte_ses_prix.sql`, les trois gros fichiers de la session 6 ligne à ligne, `figer.mts` joué | le tableur : **pas vérifiable ici**, la largeur est lue dans le fichier écrit. Les suites ont été jouées par la session (« Les contrôles »). L'ancien nom : seule cette branche l'a porté, jamais `main` (`git log origin/main --oneline -- drizzle/0262_un_devis_retire_emporte_ses_prix.sql` ne rend rien), et la migration n'emploie que `IF NOT EXISTS`. Les trois gros fichiers : la seconde revue, plus bas. `figer.mts` : **pas joué** |

### La seconde revue : les trois gros fichiers de la session 6, et ses fonctions de `src/lib`

Un agent en lecture seule, sur `git diff $B6 origin/claude/blissful-galileo-6y17q0`.
Il a lu en entier le dépôt (`src/server/repositories/fournisseurs-partenaires.ts`),
le diff de l'écran et des actions, et les diffs des modules neufs. Chaque
trouvaille a été relue dans l'arbre fusionné avant d'être corrigée ou écartée.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| `git grep -n 'toLowerCase() === "null"' -- src` | 10. `champDuModele` (`src/lib/json-du-modele.ts:113`), née dans ce lot, à côté de sept copies du même nettoyage | vrai en partie ; corrigé pour les deux qui font le même calcul : `src/lib/document-vehicule-lu.ts` et `src/lib/ticket-imprime.ts` (qui ôte d'abord les caractères de contrôle) passent par elle. Écartées, les cinq qui ne font que `trim` (`attestation-lue.ts:47`, `lire-allure-devis.ts:243`, `lire-croquis.ts:226`, `lire-ticket.ts:204`, `observation.ts:222`) : c'est une autre règle, sans resserrer les espaces ni borner (le `pied` d'une allure tient plusieurs lignes) |
| `git grep -n "champDuModele(v, 160)" -- src` | 11. `nomDuPrix` et `champDuModele(…, 160)` font le même calcul | vrai ; corrigé : `nomDuPrix` (`src/lib/prix-achat.ts`) est `champDuModele(brut, 160)` et rend `null` sans nom ; le devis lu nomme ses lignes par elle (`src/lib/devis-fournisseur-lu.ts`) |
| `git grep -n "trim().slice(0, 60)\|reference, 60" -- src` | 12. la borne d'une référence écrite trois fois | vrai ; corrigé : `referenceDuPrix` (`src/lib/prix-achat.ts`), lue par l'étiquette, le devis lu et les deux actions ; `git grep -n "trim().slice(0, 60)" -- src/app/reglages/fournisseurs` ne rend plus rien |
| `sed -n '137p;298p'` du dépôt | 13. le type d'une ligne de prix écrit deux fois | vrai ; corrigé : `ajouterPrixAchat` prend `LigneDePrix` |
| `git grep -n "prix choisi\|Augmentés à l" -- src` | 14. le pluriel écrit à la main, et un `?? 0` qui masquait l'absence de hausse | vrai ; corrigé : `nombreAccorde` et `motAccorde` (`src/lib/accord.ts`), la phrase ne se pose que sous une hausse. « Retirer ce prix » et « Retirer les 3 prix » restent : ce n'est pas un accord (« ce », « les N ») |
| `git grep -n '"fournisseur"'` dans l'écran et les actions | 15. « une étiquette se scanne chez un fournisseur » décidé dans l'écran, et écrit deux fois | vrai ; corrigé : `seScanneUneEtiquette` (`src/lib/etiquette-lue.ts`), lue par le bouton et par l'action, comme `seRetire` |
| `git grep -n "pièce" -- src/lib/etiquette-lue.ts` | 16. « une plante se compte à la pièce » en dur, deux fois | vrai ; corrigé : `UNITE_D_UNE_ETIQUETTE`, dans l'action et dans le nom de la case |
| `sed -n '338,341p;631,635p'` des actions | 17. une ligne dont l'ancien prix part pendant qu'elle le remplace comptée refusée, et l'étiquette répondant « Réessayez » : corrigé dans l'appelant | vrai ; corrigé à la racine, dans `prendreLesLignes` : l'ancien parti, la ligne s'ajoute ; le refus de l'action, qui compensait, est retiré. Un cas neuf sans hasard (`scripts/test-gestes-des-prix-db.ts` : l'ancien tenu par `FOR UPDATE`, l'étiquette qui l'attend, puis il part) ; le cas de course n'admet plus « Réessayez » |
| `git grep -n "haussesPosees" -- src` | 18. la hausse tenue dans une table à côté du crochet, avec un cas « absente » | écarté : `useRetraits` masque et écrit **par identifiant de ligne** (`estRetire`, `enEcriture`, `ecrits`, `src/components/atlas/useRetraits.ts`), pour dix-huit écrans (`git grep -l "useRetraits(" -- src`). Lui faire porter les données d'un geste changerait leur écriture à tous pour un seul. La table est la donnée de la hausse ; le cas « absente » est la réponse du type à une clé sans sa hausse |
| `sed -n '240,248p'` de `useRetraits.ts` | 19. une branche à un prix à côté de `retirerEnsemble`, qui fait le même retrait | vrai ; corrigé : `retirerLesPrix` passe toujours par `retirerEnsemble`, et `lesPrixEnMots` écrit le libellé une fois |
| `grep -n "hausseEnCours"` dans l'écran | 20. « Retirer » un devis restait offert pendant qu'une hausse attend ; écrite d'abord, la hausse rendait ses prix les siens, et le devis retiré ensuite ne les emportait plus | vrai ; corrigé : le bouton (`BoutonRetirer`, commun au prix et au devis) s'éteint comme les autres pendant une hausse ; `scripts/test-gestes-des-prix-e2e.ts` le vérifie, et vérifie qu'il revient la hausse écrite |
| `git grep -n "Photothèque" -- src/app` | 21. une troisième feuille « photo, photothèque, fichier » | écarté, à lui : les trois feuilles ont trois dessins (`AjoutDocument.tsx:173`, `FicheApprenti.tsx:647`, celle-ci, tirée de sa planche `appli/soignee/prix-du-fournisseur.html`), et leurs pictos ne s'accordent pas. Les unir est un choix d'apparence, qui se dessine d'abord (`CLAUDE.md` §3 bis) |
| `git grep -c "spreadsheetml.sheet"` dans l'écran | 22. la liste des fichiers acceptés écrite trois fois | vrai ; corrigé : `DEVIS_RECU` et `DOCUMENT_RECU` (`src/lib/devis-fournisseur-lu.ts`, à côté de `typeDuFichierRecu`) ; l'écran n'en écrit plus aucune |
| `git grep -n "prixAugmente\|sourceDeLaHausse\|prixBarre(" -- src` | 23. le serveur composait la hausse à part de l'aperçu de l'écran | vrai ; corrigé : `augmenterLesPrix` remplace chaque prix par `apresLaHausse`, la règle qui le montre pendant « Annuler » ; il reçoit le taux et le jour |
| `git grep -n "lu.taux" -- src` | 24. un prix voyageait dans le champ `taux` de la lecture de la case | vrai ; corrigé : `LectureDeLaCase = { valeur } \| { refus }` (`src/lib/feuilles-du-taux.ts`), dans la feuille, les actions, l'acompte du devis et `scripts/test-feuilles-du-taux.ts` |
| `git grep -n "tauxEnMots\|chiffreLisible" -- src/components/atlas/FeuilleDuTaux.tsx` | 25. deux écritures du même chiffre dans la même case | vrai ; corrigé : `chiffreLisible` pour la case et pour ses raccourcis. Écarté, `contenantEnMots` (`src/lib/etiquette-lue.ts`) : il récrit un texte imprimé (« C1.5L »), il ne relit pas un chiffre |
| `sed -n '241p;324,325p'` du dépôt | 26. « Un prix ne se change jamais sur place », démenti par le retrait d'un devis | vrai ; corrigé : le commentaire de `quiRemplace` (`src/server/repositories/fournisseurs-partenaires.ts`) dit « un montant », et nomme la seule récriture, celle du montant barré (`retirerDevisRecu`) |
| `git grep -n 'min-h-\[40px\] pl-2.5'` | 27. « retirer l'ancien, insérer le nouveau » écrit trois fois, et le bouton « Retirer » deux fois | vrai ; corrigé : `remplacerDans` (le dépôt) pour le devis, le prix touché et la hausse ; `BoutonRetirer` dans l'écran |
| `git grep -n 'raccourcis=' -- src` | 28. 5, 10 et 15 en dur | vrai ; corrigé : `HAUSSES_PROPOSEES` (`src/lib/feuilles-du-taux.ts`), dans ses mots |
| `sed -n '269p;303p'` des actions ; `src/lib/devis-fournisseur-lu.ts:348` | 29. la société de la hausse non vérifiée ; un `return` qui recopiait ; `(d.fichierNom ?? "PDF")` | les deux premières corrigées (`estUnIdentifiant(societeId)`, `return lu`). La troisième écartée : déplacée telle quelle de l'écran d'avant le lot ; un devis qui n'est pas une photo reçoit toujours son nom (`src/app/reglages/fournisseurs/actions.ts:475`) |
| ce qu'elle n'a pas pu vérifier | les suites, la concurrence entre un prix touché et un devis retiré, `ChampChiffre` pour la grande case de la feuille, l'écran | les suites : jouées par la session (« Les contrôles »). La concurrence : `scripts/test-gestes-des-prix-db.ts`, « un prix d'un devis changé pendant que ce devis se retire, dix fois ». La grande case : `npx tsx scripts/test-chiffre-dans-la-case.ts` (voir « Les contrôles »). L'écran : les suites navigateur de la fiche (`test-gestes-des-prix-e2e`, `test-fournisseurs-devis-e2e`) |

## Les contrôles, avec leurs chiffres

Sur la base d'essai montée (`source scripts/monter-base-locale.sh` : 4
migrations appliquées, 0268 et la nôtre, alors 0272, comprises). Après la
fusion de `main` d'avant la batterie (sa 0272, le verrou allumé, et la nôtre
devenue 0273), rejouées sur la base remontée : `test-migration-0273-base-habitee`,
`test-devis-retire-emporte-ses-prix-db` (12), `test-gestes-des-prix-db` (26),
`test-methode-des-taux-db` (0 échec), `test-devis-prix-achat-db` (8),
`test-liens-dans-l-entreprise-db`, `test-import-tarifs-db`,
`test-reprise-du-devis-db` : 8 sur 8 à zéro.

| Contrôle | Commande | Résultat |
|---|---|---|
| suites pures et en base, sur l'arbre fusionné | les 57 et 93 de « Les inventaires », une à une (`npx tsx scripts/<suite>`) | 150 sur 150 à zéro |
| les mêmes, après les corrections des deux revues | 59 pures (`test-vehicules.ts` et `test-ticket-imprime.ts` en plus, leurs modules touchés) et 93 en base | 152 sur 152 à zéro |
| suites navigateur des deux lots | `npm run test:e2e -- --seulement "<les 32>"` | premier passage : 31 sur 32, la rouge était la suite (`test-methode-des-taux-e2e` : son acompte était fait pour un particulier, et un particulier n'a pas de facture d'acompte, « Un particulier n'en a pas besoin ») ; corrigée, puis après les corrections des revues : 32 sur 32 |
| l'Excel, la ligne de la facture d'acompte et sa largeur | `npx tsx scripts/test-dossier-trois-fichiers.ts` | 34 sur 34 ; les mots retirés : rouge ; les largeurs remises fixes : rouge (33 sur 34) ; restauré, vérifié par `cmp` |
| la ligne de l'Excel en base, six situations | `npx tsx scripts/test-methode-des-taux-db.ts` | 28 ✓, 0 échec ; les mots mis sur toute facture d'acompte : rouge |
| l'étiquette dont l'ancien prix part | `npx tsx scripts/test-gestes-des-prix-db.ts` | 26 sur 26 ; l'ancien comptage remis : 24 sur 26 ; restauré, vérifié par `cmp` |
| le compilateur | `npx tsc --noEmit` | 0 erreur |
| les gardes du dépôt | `test-pas-de-doublon`, `test-pas-de-pansement`, `test-pas-de-code-mort`, `test-couches`, `test-aucun-tiret`, `test-chartes-lisibles` (17), `test-chiffre-dans-la-case` (6), `test-une-seule-capitale`, `test-aucune-fleche`, `test-nom-cause`, `test-toujours-un-retour` (561 écrans), `test-une-seule-recherche`, `test-numeros-migrations` (4), `test-todo-sans-titre-menteur`, `garde-doublons` et `garde-tirets` (`{}`), `verifier-memoire` | tous verts |
| l'affichage de la cellule dans un tableur | aucun tableur ici | **pas vérifiable ici** : la largeur est lue dans le fichier écrit |
| `appli/scripts/facture-d-acompte-pour-tous/figer.mts` | il lance l'appli et le navigateur pour refaire une planche publiée | **pas joué** ; compilé (`npx tsc --noEmit`) |

## La batterie

Une seule, pour les deux lots, sur son « oui » du 28 décembre 2026 (« joue une
seul batterie pour vous deux ») : `npm run verifier:avant-livraison`, niveau 3
(`npm run niveau` : 155 fichiers, la migration 0273 et l'argent), sur le commit
`744a28d74` (la fusion de `main` faite juste avant).

| Étape | Résultat |
|---|---|
| Types, Lint, Atelier, Construction, Mémoire du dépôt, Fournisseurs d'IA | verts |
| Suites base de données | **797 sur 798** : `test-mode-emploi.ts` rouge, 38 sur 39 |
| Données de démonstration | vert |
| Suites navigateur | 279 sur 279 |
| Connexion derrière un proxy | vert |

**Le rouge venait de ce lot.** Le mode d'emploi de l'assistant prouve chaque
geste par un morceau de son écran (`src/lib/fiches-mode-emploi/entreprise.ts`,
la fiche `fournisseur-prix`) ; la seconde revue avait déplacé deux de ces
morceaux : le libellé « Retirer le devis » vit dans `BoutonRetirer`, et les
hausses proposées dans `HAUSSES_PROPOSEES`. La suite l'a dit : « Le code a
bougé sous le mode d'emploi ». Corrigé dans la fiche : ses preuves citent
`quoi={…le devis…}` et `raccourcis={HAUSSES_PROPOSEES}`, et, par `ailleurs`,
`HAUSSES_PROPOSEES = ["5", "10", "15"]` dans `src/lib/feuilles-du-taux.ts`, là
où vivent désormais les « 5, 10, 15 % » que la fiche enseigne.
`npx tsx scripts/test-mode-emploi.ts` : 39 sur 39, trois fois.

**Pourquoi les listes du lot ne l'avaient pas prise** : elles suivent les
`import` des modules touchés, et cette suite lit les écrans comme du texte,
sans les importer. Le même défaut ailleurs : la suite lit toutes les fiches,
toutes vertes.

**Le rattrapage est refusé, et c'est la règle du dépôt** :
`npx tsx scripts/verifier-ce-qui-a-bouge.ts` rend « Le rattrapage ne suffit
pas : ce que le lot a changé atteint le niveau 3 ». Le chemin de la fiche
(`src/lib/fiches-mode-emploi/entreprise.ts`) tombe sous la règle de la
sécurité (`scripts/_niveau-de-risque.mjs:349`, « authentification, sessions,
isolation ou rôles »), et une correction de niveau 3 ne se rattrape pas
(`scripts/verifier-ce-qui-a-bouge.ts:136`). Le témoin de la batterie reste
rouge d'un rouge neuf : `scripts/garde-fusion-main.mjs` refuserait `main`.
Rien n'était donc poussé sur `main` : une seconde batterie entière attendait
son « oui » (`CLAUDE.md` §5 : il n'en avait donné qu'une).

### La seconde batterie, sur son « oui »

Sa réponse du 28 décembre 2026 : *« Oui lance la batterie et pousse sur
main »*. `npm run verifier:avant-livraison`, sur `5ce02f813`.

| Passage | Ce qui s'est passé |
|---|---|
| le premier | **invalide** : le conteneur avait redémarré, PostgreSQL était arrêté ; l'étape « Atelier » l'a dit (« La base d'essai est INJOIGNABLE », `ECONNREFUSED 127.0.0.1:5432`), et 304 suites sont tombées faute de base. Rien de l'application. Base remontée (`source scripts/monter-base-locale.sh` : « PostgreSQL et Redis sont prêts, base migrée ») |
| le second | refusé par l'outil, code 2 : « LE VERDICT PRÉCÉDENT ÉTAIT ROUGE, on rejoue ses rouges » ; le code n'ayant pas bougé, c'est le chemin du dépôt : `npx tsx scripts/verifier-ce-qui-a-bouge.ts` |
| le rattrapage des 304 | Types, Lint, Atelier et Données de démonstration verts ; **suites base 798 sur 798** ; **suites navigateur 278 sur 279** |
| le rouge | `test-bloquer-sans-devis-e2e.ts`, « un chantier qui attend, venu d'un devis parti, reçoit un travail à côté du devis » : la carte du 4 janvier 2027 n'a montré ni la fiche ni le nom du chantier en 15 secondes |
| rejoué seul | vert trois fois, 13 cas sur 13, sur trois décors : la base amorcée (jour visé le 29 décembre, second le 30) ; fin décembre occupée, pour que la suite travaille en janvier 2027 (jours visés le 1er et le 4 janvier) ; le 30 décembre seul occupé, le décor exact de la batterie (29 et 31) |
| le rattrapage de ce rouge | vert, 13 sur 13 : « ✅ Au vert, la fusion est ouverte au niveau 3 » |
| `main` refusionné (`scripts/planche-figee/composer.mjs`, une planche, que le lot ne touche pas) | `verifier-ce-qui-a-bouge.ts` : « Rattrapage au vert … (niveau 3) », « ✅ Au vert, la fusion est ouverte au niveau 3 » |

**Pourquoi ce rouge ne vient pas du lot.** Le lot ne touche le planning que par
une marge (`src/app/planning/TiroirDuBas.tsx:790`, `mx-[26px]` sur le bandeau
d'annulation des retraits) : `git diff 6c679d4e1 HEAD -- src/app/planning`. La
première batterie, sur le même code de l'application, le même jour, dans le même
ordre de suites (35 suites navigateur avant elle) et avec les mêmes jours visés
(29 et 31 décembre), l'avait verte (sa batterie, achevée à 3 h 38). Même code, même
décor, un vert et un rouge : un aléa de temps dans la suite, pas une règle de
l'écran. Deux pistes écartées par la mesure : le passage d'année (vert en
janvier 2027) et un jour hors du mois touché dans la grille (impossible : une
case hors du mois n'a pas de `data-jour`, `src/components/atlas/MoisCharge.tsx`,
`caseDuJour`). La cause exacte n'est pas trouvée : elle reste ouverte, avec la
suite rejouée dans l'ordre de la batterie comme seule façon de la reprendre.

## La mesure

- trouvé par la revue : 29 (9 par la première, 20 par la seconde, ses trois remarques comptées pour une) : 26 corrigées, dont 3 en partie avec la part écartée dite, et 3 écartées avec leur raison
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert

| Point | Qui le tranche |
|---|---|
| ~~une seconde batterie entière, puis `main`~~ | fait le 28 décembre 2026, sur son « oui » |
| ~~ses questions 2 et 4~~ : sa réponse, rapportée par la session 6, « Supprime les vielles phrases et refait la visite guidée » | la session 6, dans son propre lot parti de `main`, avec sa batterie sur son « oui » |
| sa question 1 : un prix changé ou augmenté reste quand son devis est retiré (la session conseille de le garder) | lui |
| le rouge aléatoire de `test-bloquer-sans-devis-e2e.ts` (« un chantier qui attend, venu d'un devis parti »), vert seul trois fois, cause non trouvée | une session du planning, dans son propre lot : rejouer la suite derrière les 35 qui la précèdent dans la batterie |
| le vrai lecteur d'étiquettes, sur ses photos du photinia (`npm run verifier:ia`) | lui, sur son espace : pas vérifiable ici |
| les trois feuilles « photo, photothèque, fichier » (véhicules, apprenti, fournisseur), trois dessins et des pictos qui ne s'accordent pas : les unir | lui, sur une planche d'abord |
| les mêmes mots dans le FEC (aujourd'hui : le registre du PDF et la ligne de l'Excel) | lui ; la session le déconseille : le FEC est lu par un logiciel, et chaque taux y a déjà sa ligne |
