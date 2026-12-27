# Le verrou du tableau des entreprises, second temps (27 décembre 2026)

Le premier temps : `docs/lot-verrou-des-entreprises.md` (migration 0271 et le
code qui marche dans les deux états). Celui-ci ferme le verrou.

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| Le premier temps servi avant que le second parte | **vérifié** : le conteneur `cause` de Scaleway sert `34c26ea5a` depuis le 27 décembre 2026 à 22 h 07 (UTC), migrations 0269 à 0271 jouées, adresse publique vérifiée, retour arrière non déclenché | `curl https://api.scaleway.com/containers/v1beta1/regions/nl-ams/containers` (lecture seule : `registry_image` finit par `34c26ea5aafa`) ; `gh api …/actions/runs/52177916941/jobs` : « Jouer les migrations », « Basculer », « Vérifier l'adresse publique » en succès, « Remettre l'image d'avant » sauté |
| Une entreprise ne lit ni n'écrit plus la ligne d'une autre | fait : 0272 pose `tenant_isolation` sur `id` et `entreprises_lecture_du_proprietaire`, puis `ENABLE` et `FORCE ROW LEVEL SECURITY`, d'un seul geste | `drizzle/0272_verrou_des_entreprises_allume.sql` ; `npx tsx scripts/test-verrou-des-entreprises-db.ts` vert sous `atlas_app` ; rouge (9 lignes d'échec) la RLS éteinte |
| Le filet qui dit qu'une table d'entreprise a sa RLS | fait : `entreprises` y compte (sa clé est `id`) | `scripts/test-toute-table-est-cloisonnee.ts` : vert verrouillé, et nomme `entreprises` la RLS éteinte |
| Une migration future qui écrirait la table sans contexte | dénoncée : toute migration postérieure à 0272 ; les huit d'avant (0040, 0043, 0046, 0050, 0075, 0115, 0120, 0178), justes à leur époque, ne le sont pas | `scripts/test-migrations-sous-rls.ts` : une fausse `0273_essai_ecrit_sans_contexte.sql` (`UPDATE entreprises SET nom = nom`) le fait rougir et il la nomme ; retirée, vert |
| Les outils des planches sous le verrou | **trouvé et corrigé** : huit cherchaient le compte de démonstration par une jointure sur `entreprises` sans contexte ; sous `atlas_app` ils s'arrêtaient sur « le compte de démonstration manque » alors qu'il était là | rouge reproduit : `entreprise-a-l-etranger/poser-le-cas.mjs` et `tva-collectee-par-facture/poser-le-cas.mjs`, code 1 ; après : les huit, code 0 (le tableau des inventaires) |
| Les deux outils qui écrivaient sans contexte | **trouvé et corrigé** : `ce-que-vous-facturez/poser-le-cas.mjs` (le rappel des pénalités, sur l'entreprise et sur le devis) et `tva-collectee-par-facture/poser-le-cas.mjs` (la périodicité de TVA) passent par `mettreAJourEntreprise` | relu en base après : `rappeler_penalites_devis` et `rappeler_penalites` à `t` ; `periodicite_tva` à `mensuelle` |
| Son espace | sans geste de sa part : il prend `main` à l'allumage, migre, puis lance le serveur ; il reçoit les deux temps ensemble, sans que l'ancien code ne tourne entre eux | `.devcontainer/demarrer.sh:214` (`mettre-a-jour.sh` avant les migrations et le serveur) ; sa fiche (issue 47) date du 26 décembre 2026 à 20 h 21 : l'espace est arrêté |

## Ce que la correction a supprimé

- les huit copies de la recherche du compte de démonstration (la jointure
  `entreprises` et `users` par le nom « Atelier Démo ») : une seule fonction,
  `leCompteDeDemo` (`appli/scripts/_compte-de-demo.ts`), qui appelle les deux
  fonctions de la connexion (`identifiantPourEmailProuve`, `lirePersonne`) ;
- les trois écritures nues de deux outils (`UPDATE entreprises SET
  rappeler_penalites_devis`, `UPDATE devis SET rappeler_penalites`, `UPDATE
  entreprises SET periodicite_tva`) : l'appli les fait par
  `mettreAJourEntreprise`, et le devis prend le rappel à sa création comme chez
  lui (`src/server/repositories/devis.ts:310-326`) ;
- le document d'attente `docs/verrou-des-entreprises-second-temps.md` et son
  patch : appliqués, ils n'avaient plus d'objet. Ce qu'ils disaient vit ici, dans
  la migration 0272 et dans `ARCHITECTURE.md` §779.

## Ce qui a été fait autrement, et pourquoi

| Ce qui était prévu | Ce qui a été fait | Pourquoi |
|---|---|---|
| sa phrase : « Tu as accès à Scaleway normalement depuis hier. Donc tu peux faire la deuxième étape. » | l'accès a servi à VÉRIFIER que le premier temps était servi ; les deux temps sont partis l'un après l'autre, chacun avec sa batterie | Scaleway joue les migrations avant de basculer l'image, et son retour arrière les garde (`.github/workflows/deployer-scaleway.yml`) : partis ensemble, si la bascule échouait, l'ancien code serait revenu sur une table verrouillée, et la création des comptes et les tournées de nuit seraient tombées sans un message |
| le patch disait 7 outils de planche à relire | 8 branchés sur `leCompteDeDemo` | `main` a apporté `siret-a-l-abonnement/poser-le-cas.mjs` le même jour, avec la même recherche (`git grep -l "FROM entreprises e JOIN users u" origin/main -- appli/scripts` : 8) |
| `papier.mjs` lisait la facture par la même jointure (sur `factures`, cloisonnée aussi) | `getFacturePourChantier(ctx, chantier)` puis `genererPdfFacturePourApercu(ctx, lue.facture.id)` | l'appli lit la facture d'un chantier par cette fonction (`src/server/repositories/factures.ts:960`) ; le papier rendu sous `atlas_app` : un PDF de 12 004 octets qui porte « Atelier Démo EI », « Mr. Jardins Tardifs », « Taille de haies » |
| le commentaire de 0271 renvoyait au document d'attente | renvoi corrigé dans 0271, SQL inchangé | 0271 est passée sur Scaleway ; le journal ne retient que le nom du fichier (`scripts/run-migrations.ts:24` et `:41`), un commentaire changé ne la rejoue pas ; un renvoi vers un fichier supprimé aurait été une documentation périmée |
| `prix-du-fournisseur/figer.mjs` et `visite-guidee/donnees.ts` lisent ou écrivent `entreprises` | laissés tels quels | ils écrivent déjà sans contexte d'autres tables sous `FORCE` (`prix_achat`, `societes_achat`, `equipes`) : ils exigent un rôle qui traverse la RLS (`postgres`, en dur dans `donnees.ts:23`), que le verrou ne change pas |

## La demande

« Tu as accès à Scalaway normalement depuis hier. Donc tu peux faire la deuxième étape. Ensuite, oui, tu peux lancer une série complète d'essais qui couvre l'hivernage, le métier, la recherche et le verrou. Mais également, tu vérifies en base réelle, tu fais des tests, tu corriges si besoin, et tu vérifies qu'il n'y a pas de rustine, pas de doublon, et que tout a été corrigé à la racine. »

## Les inventaires

| Liste | Commande | Nombre |
|---|---|---|
| outils de planche qui recopiaient la recherche du compte de démonstration, avant | `git grep -l "FROM entreprises e JOIN users u" origin/main -- appli/scripts` | 8 |
| la même recherche, après, dans tout le dépôt | `grep -rln "FROM entreprises e JOIN users u" appli/scripts scripts` | 0 |
| outils branchés sur `leCompteDeDemo`, chacun joué sous `atlas_app` contre la base verrouillée, code 0 | `grep -rl leCompteDeDemo appli/scripts \| grep -v _compte-de-demo` | 8 |
| outils de planche qui touchent encore `entreprises` | `grep -rlE '(FROM\|JOIN\|UPDATE\|INTO)\s+"?entreprises"?\b\|\bentreprises\.(id\|nom)\b\|from\(entreprises\)' appli/scripts --include=*.ts --include=*.mts --include=*.mjs` | 2 (sous `postgres`, ci-dessus) |
| scripts du dépôt qui touchent `entreprises` | la même commande sur `scripts` | 116 : 53 suites navigateur (jouées sous `postgres` : `scripts/_etapes-batterie.ts:167`), 45 suites base (toutes dans la batterie), 18 scripts relus le 27 décembre 2026 (`docs/lot-verrou-des-entreprises.md`) et 2 aides de suites navigateur venues de `main`, `_allures-e2e.ts` et `_effectif-e2e.ts`, sous `postgres` elles aussi |
| suites changées depuis le début de la branche, jouées contre la base verrouillée | `git diff --name-only 67822c5b2 HEAD -- 'scripts/test-*'`, moins les suites navigateur et les fichiers supprimés | 51, toutes vertes |
| migrations postérieures à 0272 | `ls drizzle/*.sql \| awk -F/ '$2>"0272_z"'` | 0 |

## Ce que chaque modification peut casser ailleurs

| Modification | Où ailleurs le même défaut | Qui emploie ce qui a été touché | Ce qui y a été joué |
|---|---|---|---|
| 0272 : la RLS allumée sur `entreprises` | tout lecteur sans contexte : `grep -rnE "from\(entreprises\)\|FROM entreprises" src` (relu au premier temps, et les deux lectures neuves de `main`, `fiches-securite.ts` sous `withEntreprise` et `passages-entretien.ts` sous contexte) | tout le code serveur, les suites, les outils : les inventaires ci-dessus | `npx tsx scripts/test-verrou-des-entreprises-db.ts` et les 51 suites changées, vertes ; les 324 suites base vertes sous le même verrou au premier temps (numéroté 0268) ; la batterie 2 (« La mesure ») |
| `leCompteDeDemo` et les huit outils | `grep -rln "u.email = 'demo@atlas.local'" appli/scripts` : 3, dont deux par `membres_entreprise` (pas `entreprises`) et la visite guidée sous `postgres` | `grep -rl leCompteDeDemo appli/scripts` : les huit outils | chacun lancé par `npx tsx` sous `atlas_app` contre la base verrouillée : 8 sur 8, code 0 ; deux vus rouges avant |
| le rappel des pénalités et la périodicité par `mettreAJourEntreprise` | `grep -rn "UPDATE entreprises" appli/scripts` : la visite guidée (`donnees.ts:76`) et le mode d'emploi de `case-patron` (`LISEZ-MOI.md:21`), tous deux sous `postgres` | `grep -rln "mettreAJourEntreprise" src --include=*.ts --include=*.tsx` : 11 fichiers, les réglages (identité, documents, équipe), le planning, le chantier, la lecture de l'allure | relu en base : `t`, `t`, `mensuelle` ; `npx tsc --noEmit` : 0 |
| les quatre suites qui exigent le verrou | `grep -n "entreprise_id" scripts/test-toute-table-est-cloisonnee.ts` (le seul filtre par colonne) | la batterie (`scripts/_etapes-batterie.ts`) | vertes verrouillé ; rouges sur l'état dégradé : `test-verrou-des-entreprises-db` (9 lignes d'échec), `test-toute-table-est-cloisonnee` (nomme `entreprises`), `test-migrations-sous-rls` (nomme la fausse 0273) |
| la règle de `.claude/rules/migrations.md` | `grep -n "entreprises" .claude/rules/migrations.md` | chaque session qui écrit une migration | pas vérifié : un texte, sans code |

## La revue indépendante

(remplie après la revue)

## La mesure

- trouvé par la revue : 0
- trouvé par le patron après livraison : 0
- contrôles : (remplis après la batterie)
- ce qui reste ouvert, et qui le tranche : rien pour ce lot.
