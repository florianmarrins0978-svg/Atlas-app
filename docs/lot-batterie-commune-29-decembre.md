# La batterie commune du 29 décembre 2026 : les lots 9, 10 et 11 ensemble sur `main`

## En bref

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| les trois lots réunis sur une branche | **fait** : la facture d'acompte pour tous (session 9), le prix de l'étiquette (session 10), les pages légales dans Réglages (cette session), sur `main` `399b0f9d0` | `git log --oneline origin/main..HEAD` ; les fusions `32d84f80a` et `65fda3865` |
| pas de doublon | **un doublon de chaque côté retiré**, et un troisième dans un ticket | ci-dessous, « Les doublons et les rustines » |
| pas de rustine | **deux retirées** : une absence avalée (un client effacé facturé quand même), une coupe de jour en UTC dans une suite | `test-siret-du-client-db.ts`, `test-jour-du-patron.ts` |
| des suites en base réelle, plusieurs situations | **501 suites jouées base montée, puis la batterie entière** | « La mesure » |
| chaque problème corrigé, puis revérifié | **fait** : 2 rouges des suites, 12 trouvailles de la revue, 1 rouge de la batterie | « La revue indépendante », « Ce que la batterie a trouvé » |
| livré | **sur `main`**, après une batterie dont le seul rouge a été corrigé, puis le rejeu que le dépôt exige dans ce cas : vert au commit `dec5f0d4e` | `.atlas-dernier-verdict.json` : vert, niveau 3 ; « La mesure » |

## La demande

> Lance la batterie et
> Vérifie qu'il n'y a pas de doublon pas de rustine tout soit corriger à la racine
> Je veux des teste en base réel pour vérifier avec plusieurs situation que tout fonctionne et rien n'ai passer ailleurs
> Corrige à chaque problème et revérifie que ça fonctionne

Avant elle : *« Ok et prend la 10 aussi »* (les lots 9 et 11 attendaient leur batterie, la 10 venait d'en finir un second).

## Les doublons et les rustines

Trois lots écrits en même temps sur les mêmes fichiers que `main` : là où deux règles se recouvraient, une seule reste.

| Ce qui existait deux fois | Ce qui reste | Ce qui est parti | Le fichier |
|---|---|---|---|
| « le chantier est fini » : la règle de `main` (`estFini`, la batterie du 28) et le rangement de la 9 par le dernier jour posé | `estFini` décide de la fin, le dernier jour range ce qui n'est pas fini (`JalonsDeRangement = PoseDuChantier & JalonsDeFin`) | la seconde façon de lire `factureEnvoyeeAt` et `termineAt` | `src/lib/onglet-chantier.ts:125`, `src/lib/chantier-etat.ts:389` |
| garder ce qu'il tape quand « Créer une facture » part d'un devis qui attend : résolu en parallèle par `main` (ton « il faut le garder en mémoire », lot 1) et par la 9 | la porte unique de `main`, `completerSaFicheDeLaSaisie`, qui sert les trois chemins | les quatre aides de la 9 (`coordonneesLues`, `completerSesNumeros`, `completerLaFicheReconnue`, `completerLaFicheDuClientAction`) et son `saisieDuClient` | `src/server/repositories/clients.ts:341`, `src/app/chantiers/nouveau/actions.ts` |
| fabriquer la pièce d'une facture d'acompte : `main` l'avait enrichie (le client de la pièce, son SIRET, ce qu'il facture, la TVA sur les débits), la 9 l'avait sortie pour ses deux portes | une seule fabrique, `faireSaFactureDans`, qui porte ce que `main` y avait mis, et les deux portes jugent les mêmes refus sur le même émetteur | la seconde lecture de l'émetteur dans la fabrique | `src/server/repositories/factures-d-acompte.ts:182`, appelée aux lignes 121 et 177 |
| un ticket ventilé par deux calculs : sa TVA par `tvaDepuisTtc`, son hors taxes du seuil des repas par `htAuTaux` | le ticket se ventile par sa TVA d'abord, comme la caisse l'imprime ; une pièce qui part d'un hors taxes (l'avoir, l'étiquette) par `htAuTaux`, et chacune le dit | le second calcul du ticket | `src/lib/achat-tva.ts:420-427` |
| décaler un jour dans la suite de la 9 : une copie à elle, coupée en UTC | `ajouterJours` et `versJourIso`, comme les autres suites | la copie | `scripts/test-facture-avant-le-dernier-jour-db.ts:56` |

**La rustine retirée.** Quand « Créer une facture » retombe sur le devis qui attend, la porte de `main` avalait l'absence de la fiche (`if (!fiche) return;`) : un client effacé entre-temps se serait facturé quand même. La 9 le refusait, la fusion l'avait perdu. La porte dit maintenant si la fiche existe, et l'écran affiche « Ce client n'existe plus. Retapez son nom. ».

## Ce que la batterie a trouvé

Un rouge, que ni les suites du lot ni la revue n'avaient vu : **« Prendre ce prix »** (lot 10, `src/components/atlas/FeuilleDuTaux.tsx:294`) garde le rayon de 10 px de sa planche (`appli/soignee/prix-de-l-etiquette.html`, ta A), et `scripts/test-boutons-arrondis.ts` veut une capsule pour tout bouton qu'aucune exception n'écrit (ta règle du 12 août 2026, « la même forme partout »).

- **Pourquoi il avait échappé** : la 10 n'avait pas joué de batterie (`docs/lot-prix-de-l-etiquette.md:97`), et mes 501 suites suivaient les imports du lot ; ce contrôle-là balaie tout `src/` sans rien importer. La batterie, qui joue toutes les suites, l'a attrapé : c'est son rôle.
- **La correction** : l'exception écrite à côté des autres cartes de choix de ce contrôle (les tuiles du moyen de paiement, les portes de Vos clients), avec sa planche et sa raison : une plage pleine largeur sur deux lignes, qu'une capsule rognerait. Le motif vise son seul repère (`data-atlas={`${props.repere}-prendre`}`) : un autre bouton carré du même fichier rougirait.
- **Ce qu'elle retire** : rien dans l'écran, qui suit sa planche ; le contrôle cesse de réclamer une forme que tu n'as pas choisie.
- **Vu rouge, puis vert** : rouge à la batterie (`1 bouton(s) rectangulaire(s) : src/components/atlas/FeuilleDuTaux.tsx:234`, ligne comptée sans les commentaires), vert deux fois seul (`npx tsx scripts/test-boutons-arrondis.ts` : « 0 échec »).

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot réuni | `git diff --name-only origin/main...HEAD \| wc -l` | 128, dont 56 sous `src/` |
| écrans atteints | `npm run niveau` | 90, niveau 3 (deux migrations, de l'argent) |
| suites que le lot peut casser | `node suites-du-lot.mjs <dossier> origin/main` (les suites qu'il change, et celles qui importent de proche en proche un fichier de `src/` qu'il change) | 633 : 501 sans navigateur, 132 navigateur |
| fichiers en conflit, fusion de la 9 | `git diff --name-only --diff-filter=U` pendant la fusion | 13 |
| fichiers en conflit, fusion de la 10 | `git diff --name-only --diff-filter=U`, pendant la fusion | 1 (`ARCHITECTURE.md`) |
| suites que la batterie a jouées | `npm run verifier:avant-livraison` | 822 en base, 290 navigateur, et huit étapes hors suites |
| renvois au paragraphe de la 9, renuméroté §783 puis §793 | `git grep -n '§793' -- . ':!*.html' \| wc -l` | 12 |
| appelants de la porte unique de la fiche | `git grep -n 'completerSaFicheDeLaSaisie(' -- src \| grep -v 'export async'` | 3 |
| appelants de `garderSurSaFicheAction` | `git grep -n 'garderSurSaFicheAction(' -- src scripts \| grep -v 'export async'` | 3 (l'écran, deux cas de suite) |
| appelants du seuil des repas | `git grep -n 'factureRepasExigee(' -- src \| grep -v 'export function'` | 4 |
| appelants de la TVA d'un ticket | `git grep -n 'tvaDepuisTtc(' -- src \| grep -v 'export function'` | 5 |
| appelants de `htAuTaux` | `git grep -n 'htAuTaux(' -- src \| grep -v 'export function'` | 2 (l'avoir, l'étiquette) |
| la règle « fini » écrite en clair | `git grep -nE 'factureEnvoyeeAt \|\| [a-z.]*termineAt' -- src` | 1, `chantier-etat.ts:389` |
| les numéros de migration | `ls drizzle/*.sql \| xargs -n1 basename \| cut -c1-4 \| sort \| uniq -d` | 0274 et 0281 n'en croisent aucun (les doublons anciens, 0035 à 0076, sont sur `main`) |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| la fusion de la 9 : le rangement par le dernier jour sur `estFini` | `git grep -nE 'factureEnvoyeeAt \|\| [a-z.]*termineAt' -- src` : 1 | `git grep -n 'estFini(' -- src` : 4 lecteurs | `test-onglet-chantier.ts`, `test-facture-avant-le-dernier-jour-db.ts` (17 cas), `test-creneaux-chantier.ts`, et la batterie |
| la fusion de la 9 : une seule porte pour garder ce qu'il tape | `git grep -n 'completerLaFiche(' -- src \| grep -v 'export async'` : 2, la règle une fois | `git grep -n 'garderSurSaFicheAction(' -- src scripts` : l'écran et deux cas | `test-siret-du-client-db.ts` (16 cas, dont le client effacé, vu rouge sur la porte qui avale), `test-nouveau-chantier-e2e`, `test-facture-sans-devis-e2e` dans la batterie |
| la fusion de la 9 : une seule fabrique de la facture d'acompte | `git grep -n 'faireSaFactureDans(' -- src` : 2 portes | `npm run niveau` : la facture, le planning, Ma TVA | `test-facture-d-acompte-db.ts` (49 cas), `test-siret-du-client-db.ts`, `test-facture-d-acompte-e2e`, `test-factures-d-acompte-chez-la-comptable-e2e` dans la batterie |
| la fusion de la 9 : le relevé de TVA (la pièce sans devis et le régime par ligne) | `git grep -n 'ligneDeLAcompte(' -- src` : 2 | `npm run niveau` : `/termines/tva/collectee` | `test-methode-des-taux.ts`, `test-tva-collectee-par-facture-e2e` dans la batterie |
| la fusion de la 10 : son §792 avant le §793 | `grep -n '^## §79' ARCHITECTURE.md` : un numéro chacun | `git grep -n '§792' -- . ':!*.html'` | `node scripts/verifier-memoire.mjs` dans la batterie |
| le seuil des repas lu sur la ventilation du ticket | `git grep -nE '/ \(1 \+' -- src` : 1, un poids du mode d'emploi (`mode-emploi.ts:276`), pas un TTC | `git grep -n 'factureRepasExigee(' -- src` : 4 | `test-achat-tva.ts` ; 300 000 totaux de 0,01 à 500 € à six taux comparés à l'ancien calcul (`npx tsx seuil.ts`) : 0 écart |
| les deux cas SIRET sur la règle nouvelle | `git grep -n "Un particulier n'en a pas besoin" -- src scripts` : 0 | `git grep -ln 'factureDAcompte(ctx' -- scripts` : la suite seule les tient | `test-siret-du-client-db.ts` : 15 sur 15, puis 16 sur 16 |
| la suite de la 9 sur le décalage du dépôt | `npx tsx scripts/test-jour-du-patron.ts` : il comptait la coupe | `git grep -ln 'const plus = ' -- scripts/test-facture-avant-le-dernier-jour-db.ts` : la suite seule | `test-jour-du-patron.ts` vert, `test-facture-avant-le-dernier-jour-db.ts` 17 cas verts |
| `retour.js` écrit au §784, l'exception au §311 | `git grep -nE '^\s*history\.back\(\);' -- src public appli` : 3, `retour.js` (deux copies) et une planche | `git grep -n 'src="retour.js"' -- appli public` : les deux pages et leurs copies, 4 | les 4 liens de `appli/la-porte-en-plein-air.html` et leurs deux « Retour » : 8 sur 8, 8 rouges sans le script ; `test-retours-reglages-e2e` dans la batterie |
| la page des questions de l'assistant, refaite | `grep -c 'Prendre ce prix\|tapez ce que le client vous verse' docs/assistant-questions-reponses.md` : 3 | engendrée (`scripts/engendrer-questions-reponses.ts`) | 599 questions ; `test-mode-emploi.ts` 39 sur 39 |

## La revue indépendante

Faite par le skill `revue-des-oublis`, sur la branche réunie, avant la batterie. Douze trouvailles, chacune relue dans le code.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| la page engendrée face à ses fiches : `docs/assistant-questions-reponses.md` contre `src/lib/fiches-mode-emploi/` | 1. jamais refaite sur les fiches des lots 9 et 10 | **corrigé** : refaite, 599 questions (`npx tsx scripts/engendrer-questions-reponses.ts`) |
| les noms qu'une fusion a retirés, cherchés dans la mémoire : `git grep -n completerLaFicheDuClientAction -- ARCHITECTURE.md docs` | 2. le §793 et le document de la 9 nommaient `completerLaFicheDuClientAction` | **corrigé** : ils nomment `garderSurSaFicheAction` (`git grep -n completerLaFicheDuClientAction -- src scripts` : 0) |
| le document des fusions : `git diff --name-only origin/main...HEAD -- 'docs/lot-*.md'` | 3. aucun document ne disait ce qui s'est tranché en fusionnant | **corrigé** : ce document, `docs/lot-batterie-commune-29-decembre.md`, avec chaque décision et son fichier (« Les doublons et les rustines ») |
| les écrans regardés du lot 11 : `docs/lot-pages-legales-dans-reglages.md:117` contre `npm run niveau` | 4. trois regardés sur 95 atteints, sans raison pour les autres | **corrigé** : le lot ne change que `src/app/reglages/page.tsx`, deux fiches de l'assistant et une version 0.2 de la politique dans `versions.ts` (`git show --stat 1be19d24a 7051f83cd -- src`) ; les 92 autres écrans ne sont atteints que par ces deux derniers, et la politique ne s'y affiche pas (la porte fait accepter les conditions, `src/app/bienvenue/page.tsx:92`) : pas regardés un à un, leurs suites navigateur jouent dans la batterie |
| les écrans regardés du lot 9 : `grep -n 'npm run voir' docs/lot-facture-d-acompte-pour-tous.md` | 5. aucun `npm run voir` | **fait autrement** : le jeu de démo n'a ni acompte ni facture en brouillon (`grep -c acompte src/server/db/seed.ts` : 0) ; la facture, Ma TVA collectée et la page de l'acompte sont ouvertes dans Chromium par `test-facture-d-acompte-e2e`, `test-tva-collectee-par-facture-e2e`, `test-factures-d-acompte-chez-la-comptable-e2e`, dans la batterie |
| les écrans regardés du lot 10 : `docs/lot-prix-de-l-etiquette.md:53` contre `git grep -n 'tvaDepuisTtc(' -- src` | 6. « résultat identique » était faux pour `tvaDepuisTtc`, montée par `FeuilleAchat` | **corrigé** dans ce document : `FeuilleAchat` sert `/termines/tva` et `/termines/comptable` ; ouverte par `test-tva-calculette-e2e`, `test-prix-d-achat-en-franchise-e2e`, `test-achat-hors-periode-e2e` dans la batterie ; le jeu de démo n'a ni achat ni fournisseur |
| le même calcul écrit deux fois : `git grep -n 'htAuTaux(\|tvaDepuisTtc(' -- src` | 7. la TVA d'un ticket par `tvaDepuisTtc`, son hors taxes du seuil par `htAuTaux` | **corrigé** : une ventilation par ticket (`achat-tva.ts:420-427`) ; 300 000 totaux comparés, 0 verdict changé |
| ARCHITECTURE face au code : `public/retour.js:42` contre le §311 | 8. `retour.js` fait `history.back()`, le §311 dit que ses objections tiennent | **corrigé** : une ligne au §784, un renvoi au §311 (`git grep -n 'retour.js' -- ARCHITECTURE.md` : 2) |
| TODO face aux points ouverts : `grep -n 'pas vérifi' docs/lot-pages-legales-dans-reglages.md` contre `TODO.md` | 9. le haut des deux pages sur son iPhone, sans entrée | **corrigé** : une entrée dans `TODO.md` |
| les liens vers les pages légales : `git grep -n 'conditions-utilisation\.html\|confidentialite\.html' -- appli` | 10. quatre liens de `appli/la-porte-en-plein-air.html` non comptés, leur « Retour » jamais joué | **corrigé** : joués dans Chromium, 8 retours sur 8, 8 rouges sans `retour.js` ; le document du lot 11 les compte |
| les nombres des documents, leur commande rejouée : `docs/lot-facture-d-acompte-pour-tous.md:77` | 11. « 7 lecteurs du dernier jour », la commande rend 6 | **corrigé** : 6, et le septième nommé, qui lit par `dateDesTravauxQuiSuit` |
| les commandes des documents, leur fichier cherché : `ls scripts/generer-version-*.ts` | 12. `generer-version-cgu.ts` n'existe plus | **corrigé** : chaque ligne porte le nouveau nom à côté de l'ancien (`git grep -n generer-version-cgu -- scripts src` : 0) |
| ce qu'elle n'a pas pu vérifier | les suites, `tsc`, le navigateur ; le chemin d'erreur de la fiche du client | **joué** : les suites et les deux batteries (« La mesure ») ; le chemin d'erreur avait bien disparu à la fusion (`src/server/repositories/clients.ts:341` rendait sans rien dire), il est rendu à la porte unique et tenu par un cas neuf de `npx tsx scripts/test-siret-du-client-db.ts` |

## La mesure

| Contrôle | Commande | Résultat |
|---|---|---|
| les suites que le lot peut casser, base montée, avant la batterie | `bash jouer.sh` sur la liste de `suites-du-lot.mjs` | 501 jouées : 499 vertes, 2 rouges (`test-jour-du-patron.ts`, `test-siret-du-client-db.ts`), corrigés à leur source et rejoués verts |
| les migrations sur base habitée | `npx tsx scripts/test-migration-0274-base-habitee.ts`, `npx tsx scripts/test-migration-0281-base-habitee.ts` | 7 cas et 5 cas, verts |
| la fabrique de la facture d'acompte, ses deux portes | `npx tsx scripts/test-facture-d-acompte-db.ts` | 49 cas verts |
| la facture ouverte avant le dernier jour | `npx tsx scripts/test-facture-avant-le-dernier-jour-db.ts` | 17 cas verts |
| la fiche du client, ses trois chemins, le client effacé | `npx tsx scripts/test-siret-du-client-db.ts` | 16 cas verts ; le cas du client effacé vu rouge quand la porte avale l'absence |
| le seuil des repas, avant et après | `npx tsx seuil.ts` | 300 000 totaux, 0 verdict changé |
| les « Retour » des pages légales depuis la planche de la porte | `node porte.mjs` | 8 sur 8 ; 8 rouges sans `retour.js` |
| types, lint | `npx tsc --noEmit`, `npx eslint` | 0 erreur |
| la première batterie, au commit `d860c9780` | `npm run verifier:avant-livraison` | 9 étapes vertes sur 10 ; 821 suites en base sur 822, 290 suites navigateur sur 290 ; son seul rouge, `test-boutons-arrondis.ts`, corrigé puis vert deux fois seul |
| la seconde mesure, sur la correction | `npx tsx scripts/verifier-ce-qui-a-bouge.ts` (une seconde batterie, `npm run verifier:avant-livraison`, le refuse après un verdict rouge, et l'envoie là) | verte au commit `dec5f0d4e` : types, lint, atelier, 822 suites en base sur 822. Les suites navigateur, vertes à la première batterie, ne se rejouent pas : la correction ne touche qu'un contrôle sans écran. Un premier rejeu a été coupé par ma propre limite de temps (25 minutes, code 124), à 735 suites sans rouge, et relancé sans limite |

- trouvé par la revue : 12
- trouvé par la batterie : 1
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert, et qui le tranche

| Point | Qui | Où |
|---|---|---|
| le haut des deux pages légales dans l'appli installée sur ton iPhone | toi, en les ouvrant depuis Réglages | `TODO.md` |
| la règle de la caisse pour un ticket (sa TVA d'abord) : choisie par la session 10 sur ton « Faut faire ce qu'il y a de mieux » ; aucun ticket ne la contredit dans les suites, mais aucune caisse réelle n'a été lue | ton comptable, s'il en voit un qui diffère d'un centime | `src/lib/achat-tva.ts:170` |
