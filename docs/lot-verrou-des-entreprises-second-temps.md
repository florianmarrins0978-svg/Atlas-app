# Le verrou du tableau des entreprises, second temps (27 décembre 2026)

Le premier temps : `docs/lot-verrou-des-entreprises.md` (migration 0271 et le
code qui marche dans les deux états). Celui-ci ferme le verrou.

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| Le premier temps servi avant que le second parte | **vérifié** : le conteneur `cause` de Scaleway sert `34c26ea5a` depuis le 27 décembre 2026 à 22 h 07 (UTC) ; migrations 0269 à 0271 jouées ; adresse publique vérifiée ; retour arrière non déclenché | `curl https://api.scaleway.com/containers/v1beta1/regions/nl-ams/containers` (lecture seule : `registry_image` finit par `34c26ea5aafa`) ; `gh api …/actions/jobs/<deployer>/logs` : « Migrations vertes : 3 appliquée(s), 270 déjà à jour » ; « Remettre l'image d'avant » sauté |
| Une entreprise ne lit ni n'écrit plus la ligne d'une autre | fait : 0272 pose `tenant_isolation` sur `id` et `entreprises_lecture_du_proprietaire`, puis `ENABLE` et `FORCE ROW LEVEL SECURITY`, d'un seul geste | `drizzle/0272_verrou_des_entreprises_allume.sql` ; `npx tsx scripts/test-verrou-des-entreprises-db.ts` vert sous `atlas_app`, rouge (9 lignes d'échec) la RLS éteinte |
| Le retour arrière manuel de Scaleway | **trouvé par la revue et corrigé** : il acceptait n'importe quel commit ; après 0272, un code d'avant 0271 y aurait créé les comptes sans contexte (refusé) et ses tournées de nuit n'y auraient vu aucun compte, sans que la vérification finale le voie. 0272 écrit son plancher, le retour refuse un commit qui ne le franchit pas | `scripts/plancher-du-retour.mjs`, `.github/workflows/revenir-en-arriere-scaleway.yml` ; `npx tsx scripts/test-plancher-du-retour.ts` (rouge avant la ligne dans 0272, vert après) ; sur les vrais commits : `71991e24ea4b` (servi avant le premier temps) refusé, `34c26ea5aafa` accepté |
| Le filet qui dit qu'une table d'entreprise a sa RLS | fait : `entreprises` y compte, tirée du schéma (la table que visent les clés étrangères des `entreprise_id`), sans être nommée | `scripts/test-toute-table-est-cloisonnee.ts` : vert verrouillé ; nomme `entreprises` la RLS éteinte |
| Une migration future qui écrirait la table sans contexte | dénoncée, toute migration postérieure à 0272, sous les trois formes (`UPDATE t SET`, `UPDATE t alias SET`, `DELETE FROM t`) ; les huit d'avant (0040, 0043, 0046, 0050, 0075, 0115, 0120, 0178), justes à leur époque, ne le sont pas | `scripts/test-migrations-sous-rls.ts` : une fausse 0273 le fait rougir et il la nomme (« La mesure ») ; la forme avec alias passait avant la revue |
| Les outils des planches sous le verrou | **trouvé et corrigé** : huit cherchaient le compte de démonstration par une jointure sur `entreprises` sans contexte ; sous `atlas_app` ils s'arrêtaient sur « le compte de démonstration manque » alors qu'il était là | rouge reproduit : `entreprise-a-l-etranger/poser-le-cas.mjs` et `tva-collectee-par-facture/poser-le-cas.mjs`, code 1 ; après : les huit, code 0 |
| Les deux outils qui écrivaient sans contexte | **trouvé et corrigé** : le rappel des pénalités (sur l'entreprise et sur le devis) et la périodicité de TVA passent par `mettreAJourEntreprise` | relu en base après : `rappeler_penalites_devis` et `rappeler_penalites` à `t` ; `periodicite_tva` à `mensuelle` |
| Son espace | sans geste de sa part : il prend `main` à l'allumage, migre, puis lance le serveur, et reçoit les deux temps ensemble | `.devcontainer/demarrer.sh:214` ; sa fiche (issue 47) date du 26 décembre 2026 à 20 h 21 : l'espace est arrêté. Le bouton de Réglages : « Ce qui reste ouvert » |

## Ce que la correction a supprimé

- les copies de la recherche du compte de démonstration : huit dans les outils
  des planches (la jointure `entreprises` et `users` par le nom « Atelier
  Démo »), trois `contexteDemo()` dans les suites navigateur, la jumelle de
  `test-tva-collectee-par-facture-e2e.ts` et `contexteDeDemo()` de
  `capture-trace-reception.mts`, qui ouvrait une connexion sous un rôle qui
  traverse la RLS sans en avoir besoin : une seule fonction, `leCompteDeDemo`
  (`scripts/_compte-de-demo.ts`), qui appelle les deux fonctions de la
  connexion (`identifiantPourEmailProuve`, `lirePersonne`) ;
- les écritures nues de deux outils et d'une suite (`UPDATE entreprises SET
  rappeler_penalites_devis`, `UPDATE devis SET rappeler_penalites`, deux fois
  `UPDATE entreprises SET periodicite_tva`) : l'appli les fait par
  `mettreAJourEntreprise`, et le devis prend le rappel à sa création comme chez
  lui (`src/server/repositories/devis.ts:310-326`) ;
- dans `test-migrations-sous-rls.ts`, la copie du motif d'écriture que son
  propre contrôle éprouvait (`dangereux`) : il éprouve désormais le motif qu'il
  applique ; et les deux motifs, celui des tables filtrées et celui de
  `entreprises`, n'en font plus qu'un (`ecritLaTable`) ;
- dans `test-toute-table-est-cloisonnee.ts`, le nom `entreprises` écrit à côté
  de la règle : le schéma la donne ;
- le document d'attente `docs/verrou-des-entreprises-second-temps.md` et son
  patch : appliqués, ils n'avaient plus d'objet. Ce qu'ils disaient vit ici,
  dans la migration 0272 et dans `ARCHITECTURE.md` §779.

## Ce qui a été fait autrement, et pourquoi

| Ce qui était prévu | Ce qui a été fait | Pourquoi |
|---|---|---|
| sa phrase : « Tu as accès à Scaleway normalement depuis hier. Donc tu peux faire la deuxième étape. » | l'accès a servi à VÉRIFIER que le premier temps était servi ; les deux temps sont partis l'un après l'autre, chacun avec sa batterie | Scaleway joue les migrations avant de basculer l'image, et son retour arrière les garde (`.github/workflows/deployer-scaleway.yml`) : partis ensemble, si la bascule échouait, l'ancien code serait revenu sur une table verrouillée, et la création des comptes et les tournées de nuit seraient tombées sans un message |
| le patch disait 7 outils de planche à relire | 8 branchés sur `leCompteDeDemo` | `main` a apporté `siret-a-l-abonnement/poser-le-cas.mjs` le même jour, avec la même recherche |
| `papier.mjs` lisait la facture par la même jointure (sur `factures`, cloisonnée aussi) | `getFacturePourChantier(ctx, chantier)` puis `genererPdfFacturePourApercu(ctx, lue.facture.id)` | l'appli lit la facture d'un chantier par cette fonction (`src/server/repositories/factures.ts:960`) ; le papier rendu sous `atlas_app` : un PDF de 12 004 octets qui porte « Atelier Démo EI », « Mr. Jardins Tardifs », « Taille de haies » |
| deux lectures du compte de démonstration restent à part | `entrepriseDeDemonstration` (`scripts/_effectif-e2e.ts:40`) et `contexteDemo()` de `test-diagnostic-quatre-issues-e2e.ts` | elles lisent par la connexion de la suite (un `Pool` passé en paramètre, ou ouvert par la suite) ; `leCompteDeDemo` passe par celle de l'appli, qui resterait ouverte après leur `pool.end()` : la suite attendrait cinq minutes pour finir. Écrit dans le commentaire de `leCompteDeDemo` |
| le commentaire de 0271 renvoyait au document d'attente | renvoi corrigé dans 0271, SQL inchangé | 0271 est passée sur Scaleway ; le journal ne retient que le nom du fichier (`scripts/run-migrations.ts:24` et `:41`), un commentaire changé ne la rejoue pas ; un renvoi vers un fichier supprimé aurait été une documentation périmée |
| le journal du déploiement disait les migrations, pas la copie horaire | il dit aussi sur combien de tables la lecture de la sauvegarde a été posée | après 0272, `amorcerApres` (`scripts/_amorcer-base.mjs:93`) pose `sauvegarde_lit_tout` sur `entreprises` ; sans cette ligne, une table que la copie horaire ne lirait plus passerait en silence. `scripts/test-deployer-scaleway.ts` : vu rouge sans la ligne |

## La demande

« Tu as accès à Scalaway normalement depuis hier. Donc tu peux faire la deuxième étape. Ensuite, oui, tu peux lancer une série complète d'essais qui couvre l'hivernage, le métier, la recherche et le verrou. Mais également, tu vérifies en base réelle, tu fais des tests, tu corriges si besoin, et tu vérifies qu'il n'y a pas de rustine, pas de doublon, et que tout a été corrigé à la racine. »

## Les inventaires

| Liste | Commande | Nombre |
|---|---|---|
| copies de la recherche du compte de démonstration par une jointure sur `entreprises`, avant | `git grep -l "FROM entreprises e JOIN users u" 34c26ea5a -- appli/scripts scripts` | 9 (8 outils, 1 suite) |
| la même, après | `grep -rln "FROM entreprises e JOIN users u" appli/scripts scripts` | 0 |
| fonctions qui cherchent le compte de démonstration, après | `git grep -nE "function (leCompteDeDemo\|entrepriseDeDemonstration\|contexteDemo\|contexteDeDemo)" -- scripts appli/scripts` | 3 : `leCompteDeDemo`, et les deux qui gardent la connexion de leur suite |
| appelants de `leCompteDeDemo` | `grep -rl leCompteDeDemo appli/scripts scripts \| grep -v _compte-de-demo` | 13 : 8 outils, 4 suites navigateur, 1 capture |
| outils de planche qui touchent encore `entreprises` | `grep -rliE '(FROM\|JOIN\|UPDATE\|INTO)\s+"?entreprises"?\b\|\bentreprises\.(id\|nom)\b\|from\(entreprises\)' appli/scripts --include=*.ts --include=*.mts --include=*.mjs` | 7, tous sous `postgres` (« Hors des suites ») |
| scripts du dépôt qui touchent `entreprises` | la même commande sur `scripts` | 119 : 51 suites navigateur, 47 suites sans navigateur (dans `npm test`), 2 aides de suites navigateur, 19 autres scripts (« Hors des suites ») |
| migrations qui posent un plancher | `grep -l "^-- Plancher du code" drizzle/*.sql` | 1 : 0272 |
| suites changées depuis le début de la branche jusqu'au premier temps, jouées contre la base verrouillée | `git diff --name-only 67822c5b2 34c26ea5a -- 'scripts/test-*' \| grep -v -- '-e2e\.ts$'` | 51, toutes vertes ; jusqu'à `4eb795d2a`, 53 : les deux de plus (`test-migrations-sous-rls`, `test-toute-table-est-cloisonnee`) jouées à part, vertes |
| migrations postérieures à 0272 | `ls drizzle/*.sql \| awk -F/ '$2>"0272_z"'` | 0 |

## Hors des suites

Ce que la batterie ne joue pas, relu à la main, avec la connexion qu'il prend.
Les 18 premiers scripts ont été lus au premier temps
(`docs/lot-verrou-des-entreprises.md`) ; `capturer-tva.ts` et les outils de
planche, ce soir.

| Script | Sa connexion, et ce que le verrou y change |
|---|---|
| `scripts/_entreprise-d-essai.ts` | `DATABASE_URL` ; ses trois suites vertes sous la RLS allumée |
| `scripts/_entreprise-en-regle.ts`, `scripts/_sous-son-contexte.ts`, `scripts/creer-chantiers-test-trajets.mts`, `scripts/mesurer-porte-accueil-vide.mts`, `scripts/screenshot-ia-04.ts`, `scripts/screenshot-planning-reel.ts` | sous contexte : rien |
| `scripts/capturer-tva.ts` | pose `app.entreprise_id` avant d'écrire sa propre ligne (`:84`) : rien |
| `scripts/capture-identite.mts`, `scripts/capture-inrae.mts`, `scripts/eprouver-restauration.ts` | propriétaire, sous contexte : rien |
| `scripts/voir-envoi-au-client.mts` | propriétaire |
| `scripts/_poser-secret-temoin.ts`, `scripts/_setup-facture-jeton.mts`, `scripts/capture-facture-impayee.mts`, `scripts/capture-reste-equipes.mts`, `scripts/capture-salaries-et-equipes.mts`, `scripts/eprouver-photo-du-devis.mts` | `DATABASE_URL` ; ils écrivent nu d'autres tables cloisonnées, et exigeaient déjà un rôle qui traverse la RLS |
| `scripts/ia-sans-plafond.ts` | aucune connexion trouvée |
| `scripts/_allures-e2e.ts`, `scripts/_effectif-e2e.ts` | aides de suites navigateur, jouées sous `postgres` (`scripts/_etapes-batterie.ts:167`) : rien |
| `appli/scripts/facture-en-cases/figer.mjs`, `appli/scripts/reference-sur-la-ligne/figer.mjs` (venus de `main` pendant la batterie, `670d1d556`) | écrivent par `psql` sous `ADMIN_URL`, que leur usage donne `postgres` (leur ligne 12 et 17, leur `psql` ligne 21 et 26) : rien |
| `appli/scripts/visite-guidee/donnees.ts` | `postgres` en dur pour écrire (`:23`), l'appli pour lire : rien |
| `appli/scripts/prix-du-fournisseur/figer.mjs` | `DATABASE_URL` ; écrit nu `prix_achat` et `societes_achat` : exigeait déjà un rôle qui traverse la RLS |
| `appli/scripts/fond-sur-quelles-pages/pages.mjs`, `appli/scripts/photo-reprend-le-logo/figer.mjs`, `appli/scripts/photo-reprend-le-logo/banc/rendre-dans-le-devis.mjs`, `appli/scripts/reprendre-son-devis/figer.mjs`, `appli/scripts/supprimer-un-texte/figer.mjs` | `psql` sous `ADMIN_URL=postgresql://postgres@…` : rien |
| `appli/scripts/case-patron/LISEZ-MOI.md` | `psql -U postgres` : rien |

## Ce que chaque modification peut casser ailleurs

| Modification | Où ailleurs le même défaut | Qui emploie ce qui a été touché | Ce qui y a été joué |
|---|---|---|---|
| 0272 : la RLS allumée sur `entreprises` | tout lecteur sans contexte : `git grep -nE "from\(entreprises\)\|FROM entreprises" -- src` (relu au premier temps, et les deux lectures neuves de `main`, `fiches-securite.ts` sous `withEntreprise` et `passages-entretien.ts` sous contexte) | `git grep -lw entreprises -- src` : 156 fichiers ; les suites et les outils : les inventaires ci-dessus | `npx tsx scripts/test-verrou-des-entreprises-db.ts`, les 51 suites changées, `npx tsx scripts/test-isolation-contexte-vide-db.ts` : vertes ; la batterie (« La mesure ») |
| le plancher du retour arrière | `grep -rn "basculer --conteneur" .github/workflows` : le déploiement (son retour remet l'image servie juste avant, au moins `34c26ea5a`) et le retour manuel, désormais gardé | `grep -rn "plancher-du-retour" .github scripts` : le workflow et sa suite | `npx tsx scripts/test-plancher-du-retour.ts` (6 sur 6) ; `node scripts/plancher-du-retour.mjs 71991e24ea4b` refusé, `34c26ea5aafa` accepté. Le workflow lui-même : pas vérifié (le lancer ferait servir une autre image en production) |
| `leCompteDeDemo` et ses 13 appelants | `git grep -n "demo@atlas.local" -- scripts appli/scripts` (les connexions par le formulaire n'en sont pas) | `grep -rl leCompteDeDemo appli/scripts scripts` | les 8 outils lancés par `npx tsx` sous `atlas_app` contre la base verrouillée, code 0 ; `npx tsc --noEmit` : 0 ; les 4 suites navigateur et la capture : par la batterie (« La mesure ») |
| le rappel des pénalités et la périodicité par `mettreAJourEntreprise` | `grep -rn "UPDATE entreprises" appli/scripts scripts --include=*.ts --include=*.mts --include=*.mjs` | `grep -rln "mettreAJourEntreprise" src --include=*.ts --include=*.tsx` : 11 fichiers, les réglages (identité, documents, équipe), le planning, le chantier, la lecture de l'allure | relu en base : `t`, `t`, `mensuelle` ; `test-tva-collectee-par-facture-e2e` par la batterie |
| `ecritLaTable` dans `test-migrations-sous-rls.ts` | `grep -n "RegExp(\`UPDATE" scripts/test-*.ts` | `grep -n "ecritLaTable\|ecritDepuisUneTable\|ecritLesEntreprises" scripts/test-migrations-sous-rls.ts` : le contrôle et son propre contrôle, seuls | `npx tsx scripts/test-migrations-sous-rls.ts` vert : le motif élargi n'accuse aucune migration existante ; rouge sur une fausse 0273 avec alias (« La mesure ») |
| le filet par les clés étrangères | `grep -n "relname = '" scripts/test-toute-table-est-cloisonnee.ts` | la batterie, qui prend toute suite `test-*.ts` (`scripts/run-all-tests.ts:14`) | `npx tsx scripts/test-toute-table-est-cloisonnee.ts` : vert, 114 tables d'entreprise ; nomme `entreprises` la RLS éteinte |
| la ligne des politiques de la sauvegarde dans le journal | `grep -n "Migrations vertes" scripts/*.mjs` | `.github/workflows/deployer-scaleway.yml` | `npx tsx scripts/test-deployer-scaleway.ts` : 24 sur 24, rouge sans la ligne ; `npx tsx scripts/test-amorcer-base-scaleway.ts` : 14 sur 14 (chaque table sous RLS porte `sauvegarde_lit_tout`) |
| les commentaires de `src` qui disaient la table sans RLS | `git grep -niE "entreprises.{0,40}sans RLS\|n'en a pas \(la fuite\|ne se lira plus" -- src scripts drizzle` : 0 | `git grep -nE "0271 et 0272\|migration 0272" -- src` : les trois commentaires, rien qui s’exécute | pas vérifié : des commentaires |
| les règles de `.claude/rules/` | `grep -n "entreprises\|Plancher" .claude/rules/*.md` | chaque session, qui les lit par `CLAUDE.md` (`grep -n "@.claude/rules" CLAUDE.md`) | pas vérifié : un texte, sans code |

## La revue indépendante

Le skill `revue-des-oublis`, une fois, sur `git diff 34c26ea5a..4eb795d2a` : 12 trouvailles, chacune relue dans le code.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| ceux qui dépendent de la base hors du code : `.github/workflows/revenir-en-arriere-scaleway.yml` | 1. le retour arrière manuel accepte n'importe quel commit ; après 0272, un code d'avant 0271 ne tourne plus, et la vérification finale ne le verrait pas | **corrigée** : le plancher écrit dans 0272, `scripts/plancher-du-retour.mjs` dans le workflow ; lu : `sed -n 1,60p .github/workflows/revenir-en-arriere-scaleway.yml`, `scripts/deployer-scaleway.mjs:154-166` |
| la mise à jour depuis Réglages : `src/app/reglages/actions.ts:606` et `:639` | 2. le bouton tire `main` et migre pendant que le serveur tourne ; l'en-tête de 0272 ne le disait pas | **corrigée en partie** : l'en-tête et ce document le disent. Le code n'est pas changé : sur son espace le veilleur coupe et reconstruit le serveur juste après (`src/lib/issue-mise-a-jour.ts:76-82`, `veilleurEnVie`, `src/server/etat-banc.ts:295`), et l'espace prend `main` avant de servir (`.devcontainer/demarrer.sh:214`). Sans veilleur, l'ancienne version tourne jusqu'à ce qu'il rouvre l'espace, ce que l'écran lui demande : écrit dans `TODO.md` pour la prochaine contraction |
| `grep -lE "^\s*UPDATE\s+\"?[a-z_]+\"?\s+[a-z]{1,3}\s*$" drizzle/*.sql` | 3. `UPDATE entreprises e SET` échappait au contrôle des migrations, et la même lacune pour les cinq tables filtrées ; le contrôle du contrôle éprouvait une copie | **corrigée** : un seul motif, `ecritLaTable`, avec l'alias ; le contrôle du contrôle l'éprouve lui-même ; `npx tsx scripts/test-migrations-sous-rls.ts` vert, rouge sur une fausse 0273 |
| `grep -rln "FROM entreprises e JOIN users u" appli/scripts scripts` | 4. la jumelle dans `test-tva-collectee-par-facture-e2e.ts:75` et `:85` ; l'inventaire « 0 » était faux | **corrigée** : la suite passe par `leCompteDeDemo` et `mettreAJourEntreprise` ; la commande rend 0 |
| `git grep -nE "function (entrepriseDeDemonstration\|contexteDemo\|contexteDeDemo)" -- scripts` | 5. le même calcul existait déjà six fois | **corrigée** : `leCompteDeDemo` déplacée dans `scripts/_compte-de-demo.ts`, quatre copies retirées ; deux gardées, la raison écrite dans son commentaire (la connexion de la suite) |
| `sed -n 36,39p scripts/test-toute-table-est-cloisonnee.ts` | 6. `OR c.relname = 'entreprises'`, un cas nommé à côté de la règle | **corrigée** : la table que visent les clés étrangères des `entreprise_id` ; vert, 114 tables d'entreprise |
| `git grep -n "n'en a pas (la fuite\|ne se lira plus" -- src` | 7. trois commentaires périmés | **corrigée** : `allures-documents.ts`, la route des fichiers, `chaque-entreprise.ts` |
| `grep -c "Hors des suites" docs/lot-verrou-des-entreprises-second-temps.md` | 8. les renvois du premier lot menaient à une section absente et à un patch supprimé ; les pages pas refaites | **corrigée** : la section « Hors des suites » ici ; les deux mentions du patch réécrites ; les pages refaites (`node scripts/md-en-page.mjs`) |
| les commandes du document, puis `grep -rliE` | 9. les nombres faux (51 contre 53, 116 contre 118, les aides comptées deux fois, la casse, `origin/main`) | **corrigée** : les inventaires rejoués sur la commande insensible à la casse et sur des commits fixes ; 51 jusqu'au premier temps (`34c26ea5a`), 53 jusqu'au second, les deux de plus jouées à part |
| `git diff --name-status 3952a73f3^1 3952a73f3 -- drizzle` | 10. aucune série complète encore ; « fermé » et « Réglé » écrits avant `main` | **écartée pour l'ordre, tenue pour le fond** : `CLAUDE.md` §5 place la batterie après la revue ; ces lignes ne partent sur `main` qu'avec le code, après la batterie, dont les chiffres s'ajoutent ici et au journal |
| `sed -n 96,107p scripts/_amorcer-base.mjs` | 11. rien ne prévoit de relire sur Scaleway que 0272 est passée et que la copie horaire lit toujours `entreprises` | **corrigée** : le journal du déploiement dit le nombre de tables qui reçoivent la lecture de la sauvegarde (`scripts/deployer-scaleway.mjs`, `scripts/_amorcer-base.mjs:93` lu) ; relu après la livraison (« La mesure ») |
| `grep -n "Sept le" appli/scripts/_compte-de-demo.ts` | 12. « Sept » pour huit | **corrigée** : le commentaire réécrit (`scripts/_compte-de-demo.ts`) |
| ce qu'elle n'a pas pu vérifier | Scaleway et `gh` (interdits à la revue) ; la fiche de son espace ; les résultats annoncés ; la batterie ; la copie horaire réelle | Scaleway, `gh` et la fiche : lus par la session (le verdict) ; la batterie et la copie : « La mesure » |

## La mesure

- trouvé par la revue : 12
- trouvé par le patron après livraison : 0
- contrôles avant la batterie : `npx tsc --noEmit` : 0 erreur ; les suites du verrou et les gardes (`test-verrou-des-entreprises-db`, `test-toute-table-est-cloisonnee`, `test-migrations-sous-rls`, `test-isolation-contexte-vide-db`, `test-allure-documents-db`, `test-plancher-du-retour`, `test-deployer-scaleway`, `test-amorcer-base-scaleway`, `test-pas-de-doublon`, `test-couches`, `test-pas-de-code-mort`, `test-pas-de-pansement`) : vertes.
- contrôles vus rouges sur l'état dégradé : la RLS éteinte, `test-verrou-des-entreprises-db` (9 lignes d'échec) et `test-toute-table-est-cloisonnee` (nomme `entreprises`) ; une fausse `0273_essai_ecrit_sans_contexte.sql`, `test-migrations-sous-rls` la nomme ; 0272 sans sa ligne de plancher, `test-plancher-du-retour` rougit ; le journal sans sa ligne, `test-deployer-scaleway` rougit.
- la batterie, sur son « oui » du 27 décembre 2026 (`npm run verifier:avant-livraison`, sur `1a05a82fc`, la base locale sous le verrou) : suites base 791 sur 791, suites navigateur 277 sur 277, toutes les étapes vertes (types, lint, construction, mémoire du dépôt, connexion derrière un proxy).
- relu sur Scaleway après la livraison (`adb178a25`, déploiement 52194966606, toutes ses étapes vertes) : son journal dit « Migrations vertes : 1 appliquée(s), 273 déjà à jour ; lecture de la sauvegarde posée sur 1 table(s). » ; l'API dit `cause` et `cause-migrateur` prêts sur `adb178a25366` ; l'adresse publique a répondu après la bascule (étape « Vérifier l'adresse publique »). La copie horaire n'existe pas encore sur Scaleway (« Basculer le conteneur de la copie » sautée, faute de `SCW_CONTENEUR_SAUVEGARDE` : ses étapes 5 à 9 de `docs/scaleway-a-transmettre.md`) : la politique qui la laissera lire `entreprises` est posée, sa première copie l'éprouvera.
- ce qui reste ouvert, et qui le tranche : le bouton de Réglages sans veilleur (`TODO.md`, par une session, avant la prochaine contraction).
