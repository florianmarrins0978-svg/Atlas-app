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
| les suites de `main` qui écrivaient un prix sans sa TVA | `tauxTva: null`, comme tout geste qui ne dit pas le taux ; celles qui posaient la référence choisissent le prix par l'action de l'écran (`choisirUnPrixDAchatAction`, par `scripts/_prix-choisi.ts`) : elles ne recopient plus son calcul | `test-facture-en-cases-db`, `test-tableau-en-cases-db`, `test-vocabulaire-dictee` |
| plusieurs situations en base | la franchise et la référence ensemble : en franchise, l'article choisi pose sa référence et la ligne dit ce qu'il paie TTC (38,40 € pour 32,00 € HT à 20 %) ; un prix dont la TVA est à donner est refusé, et la Réf. tapée reste. Assujettie : la référence et le hors taxes. Au navigateur, en franchise, la case Réf. vide après un refus, puis la référence de l'article choisi, à l'écran et en base | `scripts/test-tableau-en-cases-db.ts`, `scripts/test-facture-en-cases-db.ts`, `scripts/test-prix-d-achat-en-franchise-e2e.ts` |
| les prix de la visite guidée | chacun porte son taux : 20 % (le piquet, le fil de fer), 10 % pour les plantes vivantes (le photinia, le thuya : BOFiP, BOI-TVA-LIQ-30-10-35), vide là où rien ne le fonde (le paillage, le terreau). La démo est assujettie : son coût reste le hors taxes | `appli/scripts/visite-guidee/donnees.ts` |
| ce qu'un prix d'achat montre | une seule règle, `montantQuIlDit` : sa TVA à donner, le hors taxes ; l'écran du devis le décidait aussi | `src/lib/prix-achat.ts`, `PrixDAchatDeLaLigne.tsx` |
| la consigne qui lit le devis d'un fournisseur | elle ne recopie plus la phrase de la franchise (« TVA non applicable »), que `src/lib/franchise-tva.ts` est seul à écrire : `test-mention-franchise` rougissait | `src/server/ai/services/lire-devis-fournisseur.ts` |
| les numéros de migration | 0275 (session 6) et 0276 (ce lot) restent : aucune branche ni `main` ne les tient, et 0277 à 0280 de `main` ne touchent pas ce qu'elles touchent | `scripts/test-numeros-migrations.ts` |
| les paragraphes d'`ARCHITECTURE.md` | `main` garde §783 à §789 ; les miens deviennent §790 et §791, chaque renvoi relu | `grep -n '^## §79' ARCHITECTURE.md` |

## Ce que la correction a supprimé

- les trois appels de `ceQueLAchatLaisse(c)` hors de `prixDepuisAchat` (l'écran, l'action, la dictée), qui disaient le fournisseur au hors taxes même quand il paie TTC ;
- le hors taxes comme entrée de `ceQueLAchatLaisse` : elle prend le coût (`CoutDAchat`) ;
- deux copies d'un même assistant de test (`prixChoisi`), qui recopiaient en plus le calcul de l'action : remplacées par `scripts/_prix-choisi.ts`, qui appelle l'action ;
- la décision de l'écran du devis sur un prix sans coût (`c.cout === null ? … : …`, `PrixDAchatDeLaLigne.tsx`), et la branche de `coutEnMots(null)` que rien n'atteignait ;
- deux copies du candidat de test qui calcule son coût (`enAchat`, `candidat`), réunies dans `scripts/_en-achat.ts` ;
- la copie de `sonDevisEnCases` dans `test-facture-en-cases-e2e`, rangée dans `scripts/_allures-e2e.ts` pour la seconde suite qui en a besoin ;
- « TVA non applicable » dans la consigne de lecture d'un devis fournisseur.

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
| suites en base du cœur de la rencontre | celles qui importent les neuf modules touchés, plus les 21 suites du régime (nommées à la main) et les suites non navigateur des deux lots : la commande entière sous « La revue indépendante » | 139 |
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

Jouée une fois par le skill `revue-des-oublis`, en lecture seule, sur les
fusions et les premières corrections (jusqu'à `12060a87e`). Chaque trouvaille
a été relue dans le code avant d'être corrigée ou écartée.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| la visite figée contre l'écran de `main` (`appli/visite-guidee/`) | la fiche du fournisseur y est figée sans la TVA d'un prix (`tva-du-prix`) : la visite aurait menti dès la livraison | vrai ; refigée (`histoire.mjs`, puis `parcourir.mjs`), chiffres plus bas |
| les suites qui choisissent un prix (`git grep -n "prixDepuisAchat(" -- scripts`) | `_prix-choisi.ts` recopiait le calcul de `choisirUnPrixDAchatAction` : une erreur de l'action ne l'aurait pas fait rougir | vrai ; il appelle l'action, et rend son refus (`essayerUnPrix`) ; vu rouge en retirant la référence de `ceQueLAchatLaisse` (4 échecs) |
| les candidats de test (`git grep -n "coutDAchat(" -- scripts`) | `enAchat` (`test-prix-achat`) et `candidat` (`test-feuille-main-oeuvre`) bâtissaient le même candidat | vrai ; `scripts/_en-achat.ts`, les deux suites l'importent (42 et 0 échec) |
| ce qu'un prix sans coût montre (`PrixDAchatDeLaLigne.tsx:99`, `montantDAchat`, `coutEnMots`) | trois endroits le disaient, dont l'écran, et `coutEnMots(null)` gardait une branche que rien n'atteignait | vrai ; `montantQuIlDit`, une seule règle, lue par l'écran et la phrase de chiffrage ; `coutEnMots` ne prend plus qu'un coût connu |
| la franchise et la référence ensemble, en base | aucune suite ne les croisait | vrai ; un essai neuf de `test-tableau-en-cases-db` (TTC, référence, refus d'une TVA à donner, Réf. tapée gardée), vu rouge en remettant le hors taxes dans la mention ; et au navigateur (`test-prix-d-achat-en-franchise-e2e`) |
| les écrans fusionnés, regardés, et leurs suites navigateur | ni `npm run voir` ni les suites navigateur des écrans touchés | vrai ; 12 suites navigateur rejouées (12 sur 12), puis la visite refigée, qui photographie les écrans du devis et du fournisseur sur l'appli bâtie |
| l'inventaire du cœur (« 139 ») | sa commande ne le redonnait pas (146 ou 122 selon qu'on compte `server/`), et les 21 suites du régime n'en avaient pas | vrai ; la commande exacte plus bas, qui rend 139. Les 21 suites du régime y sont nommées : elles ont été choisies à la main ; la batterie, elle, les joue toutes |
| `ARCHITECTURE.md` §205 b contre `mesureDuTravail` (`src/lib/quantite-commerciale.ts:100`) | il disait encore la quantité tirée d'une seule prestation, sans les accessoires écartés | vrai ; un paragraphe ajouté au §205 b |
| la mémoire du dépôt (`TODO.md`, `PROJECT_STATE.md`, `CHANGELOG.md`) | `TODO.md` décrivait encore deux branches ; aucune entrée du 29 ; rien ne menait à ce document | vrai ; l'entrée du 29 dans `CHANGELOG.md`, `TODO.md` et `PROJECT_STATE.md` disent ce lot |
| ce qu'elle n'a pas pu vérifier | `RechercherHistoriquePrix` rend un `prix` nu, et `enregistrerPrixHistorique` n'a aucun appelant dans `src/` ; le `catch` de `useRetraits` rend une liste vide (session 6, journalisé) | l'historique des prix : lu, déjà vrai sur `main` (`git grep -n "enregistrerPrixHistorique" -- src` : sa seule définition), hors de ce lot : une entrée dans `TODO.md`. `useRetraits` : lu, il journalise avant de rendre la liste vide, l'écran reste utilisable ; gardé |

La commande de l'inventaire du cœur, au commit `944c5101b` :

```bash
( for m in lib/prix-achat server/repositories/fournisseurs-partenaires server/repositories/lignes-prix \
           server/chiffrage/proposition-prix lib/quantite-commerciale lib/devis-fournisseur-lu \
           server/services/devis-depuis-dictee lib/feuille-main-oeuvre lib/franchise-tva; do
    grep -lE "from \"(\.\./src/|@/)$m\"" scripts/test-*.ts; done
  for t in franchise-plafond-db achats-autoliquides-db contrats-entretien-db corriger-chez-la-comptable-db \
           dates-du-mois-db documents-en-regle-db dossier-deux-mois-db facture-d-exemple-db facture-mairie-db \
           franchise-sans-tva-db hivernage-db roles-dans-l-entreprise-db pieces-importees-db rectifications-db \
           numero-tva-sur-la-facture-db facture-a-payer-db dossier-simule-db identite-entreprise \
           registre-entreprises recapitulatif-compte papier-franchise; do ls scripts/test-$t.ts; done
  git diff --name-only origin/main...944c5101b -- scripts | grep -E "scripts/test-.*\.(ts|mts|mjs)$"
) 2>/dev/null | sort -u | grep -v e2e | wc -l     # 139
```

## La batterie

À venir.

## Ce qui reste ouvert

À venir.

## La mesure

- trouvé par la revue : à venir
- trouvé par le patron après livraison : 0
