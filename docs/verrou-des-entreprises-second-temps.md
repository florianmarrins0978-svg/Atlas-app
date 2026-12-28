# Le verrou de la table des entreprises : le second temps

Sa réponse du 27 décembre 2026 : *« Et pour la 4, non, tu vas le faire toi. »*
Le premier temps est la migration 0271 et le lot
`docs/lot-verrou-des-entreprises.md`. Ce document dit comment finir.

## Pourquoi deux temps

La RLS allumée sur `entreprises`, l'ancien code ne tourne plus : la création
d'un compte posait son entreprise sans contexte (refusée), et les tâches
planifiées lisaient la table sans contexte (elles ne voyaient plus aucun
compte, sans une erreur). Le déploiement de Scaleway applique les migrations
avant de basculer l'image, et son retour arrière garde les migrations
(`.github/workflows/deployer-scaleway.yml`). `CLAUDE.md`, invariant 9 : étendre,
déployer le code, puis seulement fermer.

Le premier temps a posé la fonction `identifiants_des_entreprises()` et tout
le code qui marche dans les deux états. Les deux politiques partent avec la
RLS : posées sur une table dont la RLS est éteinte, elles ne protégeraient rien
et `test-isolation-contexte-vide-db.ts` les dénoncerait.

## Quand

Quand le code du premier temps est servi partout :

1. sur son espace : la ligne « commit servi » de sa fiche (`CLAUDE.md` §1 bis)
   ou l'écran Réglages contient le commit du premier temps, et
   `_migrations` y porte `0271_verrou_des_entreprises.sql`
   (`scripts/etat-de-la-base.ts`) ;
2. sur Scaleway (branché : 225 exécutions de `deployer-scaleway.yml` au
   27 décembre 2026, migrations puis bascule à chaque poussée sur `main`) : le
   dernier déploiement réussi contient ce commit
   (`gh api "repos/florianmarrins0978-svg/Atlas-app/actions/workflows/deployer-scaleway.yml/runs?per_page=1"`).

Le second temps est un lot de niveau 3 : une batterie, sur son « oui ».

## Comment

1. `git apply docs/verrou-des-entreprises-second-temps.patch`. S'il ne
   s'applique plus, le refaire à la main d'après la liste ci-dessous.
2. Renommer `drizzle/NNNN_verrou_des_entreprises_allume.sql` avec le premier
   numéro libre au-dessus de `main` et des branches actives (`CLAUDE.md` §6).
3. Relire chaque script de la liste « Hors des suites » ci-dessous : rôle de sa
   connexion, et s'il lit ou écrit `entreprises` sans contexte.
4. Jouer, base montée : `test-verrou-des-entreprises-db`,
   `test-toute-table-est-cloisonnee`, `test-migrations-sous-rls`,
   `test-isolation-contexte-vide-db`, `test-allure-documents-db`, puis toutes les suites base, et les trois suites
   navigateur servies sous `atlas_app`
   (`test-annulations-chez-la-comptable-e2e`,
   `test-corriger-chez-la-comptable-e2e`,
   `test-factures-d-acompte-chez-la-comptable-e2e`).
5. Supprimer ce document et le patch, avec leur ligne dans `TODO.md`, et
   écrire dans `ARCHITECTURE.md` §779 que la RLS est allumée.

## Ce que le patch contient

| Fichier | Ce qui change |
| --- | --- |
| `drizzle/NNNN_verrou_des_entreprises_allume.sql` | les politiques `tenant_isolation` (sur `id`) et `entreprises_lecture_du_proprietaire`, puis `ENABLE` et `FORCE ROW LEVEL SECURITY` sur `entreprises` ; aucune ligne touchée |
| `scripts/test-verrou-des-entreprises-db.ts` | les cas qui exigent la RLS allumée : sans contexte, rien ne se lit ni ne s'écrit ; sous le contexte de A, B ne se lit, ne s'écrit ni ne se crée ; chaque tâche ne voit que son entreprise ; le propriétaire n'écrit pas sans contexte |
| `scripts/test-toute-table-est-cloisonnee.ts` | `entreprises` compte comme table d'entreprise (sa clé est `id`) |
| `scripts/test-migrations-sous-rls.ts` | une migration postérieure à celle qui allume la RLS et qui écrit `entreprises` sans contexte est dénoncée ; les huit d'avant (0040, 0043, 0046, 0050, 0075, 0115, 0120, 0178) l'écrivaient à bon droit |
| `scripts/test-allure-documents-db.ts` | B ne lit pas l'allure de A, même par son identifiant |
| `.claude/rules/migrations.md` | la règle : `atlas_owner` lit la liste de `entreprises` sans contexte, n'y écrit qu'avec |
| `src/server/repositories/factures-atlas.ts` (à relire, rien à changer d'avance) | `lireLAcheteur` verrouille la ligne de l'entreprise (`FOR NO KEY UPDATE`, lot « Ce que vous facturez », septième temps) : sous RLS, ce verrou passe par la politique de mise à jour, que `tenant_isolation` sur `id` ouvre sous le contexte posé par le crochet et par Mon entreprise. `scripts/test-factures-atlas-db.ts` le dit, dont le cas des deux émissions simultanées |

## Hors des suites

Commande : `grep -rlE '(FROM|JOIN|UPDATE|INTO)\s+"?entreprises"?\b|\bentreprises\.(id|nom)\b|from\(entreprises\)' scripts --include=*.ts --include=*.mts --include=*.mjs`,
moins les 324 suites base : 71 fichiers, dont 53 suites navigateur (servies
sous `postgres`, que la RLS ne borne pas, sauf les trois ci-dessus) et 18
scripts. Avec les 8 outils de planche de `appli/scripts` qui lisent la table
par `DATABASE_URL`.

| Script | Connexion lue le 27 décembre 2026 |
| --- | --- |
| `scripts/_entreprise-d-essai.ts` | `DATABASE_URL` ; ses trois suites jouées vertes sous la RLS allumée |
| `scripts/_entreprise-en-regle.ts` | sous contexte |
| `scripts/_poser-secret-temoin.ts` | `DATABASE_URL` |
| `scripts/_setup-facture-jeton.mts` | `DATABASE_URL` |
| `scripts/_sous-son-contexte.ts` | sous contexte (la version commune des suites) |
| `scripts/capture-facture-impayee.mts` | `DATABASE_URL` |
| `scripts/capture-identite.mts` | propriétaire, sous contexte |
| `scripts/capture-inrae.mts` | propriétaire, sous contexte |
| `scripts/capture-reste-equipes.mts` | `DATABASE_URL` |
| `scripts/capture-salaries-et-equipes.mts` | `DATABASE_URL` |
| `scripts/creer-chantiers-test-trajets.mts` | sous contexte |
| `scripts/eprouver-photo-du-devis.mts` | `DATABASE_URL` |
| `scripts/eprouver-restauration.ts` | propriétaire, sous contexte |
| `scripts/ia-sans-plafond.ts` | aucune connexion trouvée |
| `scripts/mesurer-porte-accueil-vide.mts` | sous contexte |
| `scripts/screenshot-ia-04.ts` | sous contexte |
| `scripts/screenshot-planning-reel.ts` | sous contexte |
| `scripts/voir-envoi-au-client.mts` | propriétaire |
| `appli/scripts/visite-guidee/donnees.ts` | `postgres` pour écrire, `DATABASE_URL` pour lire |
| `appli/scripts/ce-que-vous-facturez/poser-le-cas.mjs` | `DATABASE_URL` : cherche l'entreprise par son nom, l'écrit sans contexte |
| `appli/scripts/ce-que-vous-facturez/papier.mjs` | `DATABASE_URL` : cherche l'entreprise par son nom |
| `appli/scripts/entreprise-a-l-etranger/poser-le-cas.mjs` | idem |
| `appli/scripts/prix-du-fournisseur/figer.mjs` | idem |
| `appli/scripts/tva-collectee-par-facture/poser-le-cas.mjs` | idem, et l'écrit sans contexte |
| `appli/scripts/tva-acomptes-a-part/lire-les-reglements.mjs` | idem |
| `appli/scripts/tva-acomptes-a-part/poser-le-cas.mjs` | idem |

Sous `atlas_app` et la RLS allumée, un outil de planche qui cherche
l'entreprise par son nom ne la trouve plus et s'arrête sur « Le compte de
démonstration manque » ; sous `postgres`, il marche comme avant.

## Ce qui a déjà été éprouvé sous la RLS allumée

Le 27 décembre 2026, avec le code du premier temps : ce patch appliqué, sa
migration numérotée 0268 et jouée sur une base locale, les 324 suites base
vertes (324/324) ; la RLS éteinte, `test-verrou-des-entreprises-db` compte
8 échecs et `test-toute-table-est-cloisonnee` nomme `entreprises` ; une
migration postérieure qui écrit la table sans contexte, `test-migrations-sous-rls`
la nomme. Dix suites navigateur, dont les trois servies sous `atlas_app` : 10/10. Le rapport d'entretien public regardé à
l'écran (`npm run voir`), servi sous `atlas_app`. Le détail :
`docs/lot-verrou-des-entreprises.md`.
