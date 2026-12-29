# La batterie commune : la TVA d'un prix d'achat, l'étiquette importée, la visite guidée

Le 29 décembre 2026, sur la branche `claude/intelligent-bell-53zc8t`. Deux
lots réunis avec `main` pour une seule batterie, à ta demande : le mien (« Une
étiquette importée se lit comme scannée », `docs/lot-etiquette-importee.md`,
puis « Le prix d'achat porte sa TVA », `docs/lot-tva-du-prix-d-achat.md`) et
celui de la session 6 (la visite guidée rejouée, les gestes des prix du
fournisseur, une date dite une fois : `docs/lot-visite-sur-main.md`,
`docs/lot-gestes-des-prix-du-fournisseur.md`,
`docs/lot-dates-et-visite-des-prix.md`). Ce document dit ce que la rencontre a
demandé, ce qui a été trouvé en fusionnant, ce que la revue a trouvé, et la
batterie.

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| prendre la session 6 | fait : `7f69ad066`, sa dernière poussée, est dans la branche ; son dernier commit est poussé, ses tâches sont toutes closes, elle attendait ton « oui » pour la batterie | `git log HEAD..origin/claude/blissful-galileo-6y17q0 --oneline` : 0 commit |
| prendre `main` | fait : `74b1263b2` (la seconde batterie de la rencontre du 28) | `git log HEAD..origin/main --oneline` : 0 commit |
| la référence d'un article (de `main`) et le coût d'un prix (de ce lot) | une seule règle : `prixDepuisAchat` rend ce que la ligne garde, les mots selon ce qu'il paie et la référence (`ceQueLAchatLaisse`) ; l'écran, l'action et la dictée le recopient, aucun ne refait le calcul | `src/lib/prix-achat.ts` ; `git grep -n "ceQueLAchatLaisse(" -- src` : 2 (sa définition, `prixDepuisAchat`) |
| les prix proposés sous une ligne dictée | le filtre de `main` (le premier mot de l'article dit) et le tri de ce lot (le moins cher selon ce qu'il paie) gardés tous deux | `prixAchatsProposes`, `src/lib/prix-achat.ts` ; `test-prix-achat` |
| les suites de `main` qui écrivaient un prix sans sa TVA | `tauxTva: null`, comme tout geste qui ne dit pas le taux ; celles qui posaient la référence passent par `prixDepuisAchat` (`scripts/_prix-choisi.ts`, un seul assistant) | `test-facture-en-cases-db`, `test-tableau-en-cases-db`, `test-vocabulaire-dictee` |
| les prix de la visite guidée | `tauxTva: null` : la démo est assujettie (le régime par défaut en base), son coût reste le hors taxes | `appli/scripts/visite-guidee/donnees.ts` |
| les numéros de migration | 0275 (session 6) et 0276 (ce lot) restent : aucune branche ni `main` ne les tient, et 0277 à 0280 de `main` ne touchent pas ce qu'elles touchent | `scripts/test-numeros-migrations.ts` |
| les paragraphes d'`ARCHITECTURE.md` | `main` garde §783 à §789 ; les miens deviennent §790 et §791, chaque renvoi relu | `grep -n '^## §79' ARCHITECTURE.md` |

## Ce que la correction a supprimé

- les trois appels de `ceQueLAchatLaisse(c)` hors de `prixDepuisAchat` (l'écran, l'action, la dictée), qui disaient le fournisseur au hors taxes même quand il paie TTC ;
- le hors taxes comme entrée de `ceQueLAchatLaisse` : elle prend le coût (`CoutDAchat`) ;
- deux copies d'un même assistant de test (`prixChoisi`), réunies dans `scripts/_prix-choisi.ts`.

## La demande

> Prend la session 6 avec toi et joue la batterie
> Et surtout Vérifie qu'il n'y a pas de doublon pas de rustine tout soit corriger à la racine
> Je veux des teste en base réel pour vérifier avec plusieurs situation que tout fonctionne et rien n'ai passer ailleurs
> Corrige à chaque problème et revérifie que ça fonctionne

## Les inventaires

Tirés au commit `944c5101b`, `main` et la session 6 fusionnés.

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers des deux lots contre `main` | `git diff --name-only origin/main...HEAD \| wc -l` | 163 |
| fichiers de `src/` contre `main` | `git diff --name-only origin/main...HEAD -- src \| wc -l` | 93 |
| commits des deux lots et de la rencontre | `git rev-list origin/main..HEAD \| wc -l` | 45 |
| migrations des deux lots | `git diff --name-only origin/main -- drizzle \| grep '\.sql$'` | 2 : 0275 et 0276 |
| migrations 0275 et au-dessus sur toutes les branches | `for b in $(git for-each-ref --format='%(refname:short)' refs/remotes/origin/); do git ls-tree --name-only $b drizzle/ \| grep -E '^drizzle/(027[5-9]\|028)'; done` | 0275 et 0276 de `relaxed-noether`, devenues 0279 et 0280 sur `main` ; les nôtres ; 0277 à 0280 de `main` |
| écrans atteints | `npm run niveau`, la ligne « Écrans atteints » | 90 |
| conflits de la fusion de `main` | `git diff --name-only --diff-filter=U`, pendant la fusion | 9 |
| conflits de la fusion de la session 6 | même commande | 3 (`devis.ts`, `TODO.md`, `CHANGELOG.md`) |
| appelants de `ceQueLAchatLaisse` | `git grep -n "ceQueLAchatLaisse(" -- src scripts` | 8 : sa définition, `prixDepuisAchat`, six épreuves de `test-prix-achat` |
| appelants de `prixDepuisAchat` | `git grep -n "prixDepuisAchat(" -- src scripts` | 15 |
| lectures du régime | `git grep -n "regimeDuCompte(" -- src` | 9 |
| suites changées par les deux lots | `git diff --name-only origin/main...HEAD -- scripts \| grep -E "scripts/test-.*\.(ts\|mts\|mjs)$"` | 33, dont 4 navigateur |
| suites en base du cœur de la rencontre | celles qui importent `lib/prix-achat`, `repositories/fournisseurs-partenaires`, `repositories/lignes-prix`, `chiffrage/proposition-prix`, `lib/quantite-commerciale`, `lib/devis-fournisseur-lu`, `services/devis-depuis-dictee`, `lib/feuille-main-oeuvre`, `lib/franchise-tva` (`grep -lE "from \"(\.\./src/\|@/)<module>\"" scripts/test-*.ts`), plus les 21 suites du régime et les 29 suites non navigateur des deux lots | 139 |
| renvois à mes paragraphes, §790 et §791 | `git grep -o -E '§ ?79[01]\b' -- ':!*.html' \| wc -l` | 13 |
| renvois à §783 et §784, ceux de `main`, fichier par fichier | `diff <(git grep -c -E '§ ?78[34]\b' origin/main -- ':!*.html') <(git grep -c -E '§ ?78[34]\b' HEAD -- ':!*.html')`, préfixes ôtés | 1 fichier diffère, voulu : `docs/lot-etiquette-importee.md`, qui dit son ancien numéro |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| `prixDepuisAchat` rend la référence avec les mots (`ceQueLAchatLaisse({ ...c, cout })`) | `git grep -n "achatRetenuEnMots(" -- src` : la règle et `ceQueLAchatLaisse` seules | `git grep -n "prixDepuisAchat(" -- src` : l'écran du devis, l'action, la dictée, la feuille de main d'œuvre | `test-prix-achat` (42), `test-feuille-main-oeuvre` (49), `test-tableau-en-cases-db`, `test-facture-en-cases-db`, et le cœur (139) |
| `prixAchatsProposes` : le filtre de `main` et le tri de ce lot | `git grep -n "lesMieuxNommees(" -- src/lib` : la règle seule | `git grep -n "prixAchatsProposes(" -- src` | `test-prix-achat`, `test-vocabulaire-dictee` (6) |
| les imports de `devis.ts` et `factures.ts` (`regimeDuCompte`, `habillageDesReglages`, `detacherCivilite`, `siretDuClient`) | `npx tsc --noEmit` : rien | `git grep -n "regimeDuCompte(" -- src` : 9 | les 21 suites du régime, dans le cœur |
| les prix de la visite, `tauxTva: null` | `git grep -n "ajouterPrixAchat(" -- appli scripts` : toutes les écritures portent `tauxTva` (sinon `tsc` refuse) | `appli/scripts/visite-guidee/histoire.mjs` | pas rejouée ici : l'histoire demande l'assistant ; ses écrans ne changent pas (un taux vide n'ajoute rien sous un prix, `tvaDeLaSource`) |
| les renvois d'`ARCHITECTURE.md` | `git grep -n -E '§ ?78[34]\b'` contre `main`, fichier par fichier | la mémoire du dépôt et les documents de lot | `node scripts/verifier-memoire.mjs` : cohérente ; les renvois relus à la main |

## La revue indépendante

À venir.

## La batterie

À venir.

## Ce qui reste ouvert

À venir.

## La mesure

- trouvé par la revue : à venir
- trouvé par le patron après livraison : 0
