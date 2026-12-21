# Le niveau d'un fichier d'appli (16 décembre 2026)

**Sa réponse :** *« Ensuite code »*, au troisième point ouvert du lot du fond.

`ARCHITECTURE.md` §738. Lot d'outillage : il ne touche pas l'application.
**Sa décision du 16 décembre** : une seule batterie pour ce lot et celui des
photos (`docs/lot-photos-debout-sur-le-papier.md`).

---

## Ce qui est livré

| Point | Verdict | Où |
|---|---|---|
| Un script de planche que tsc compile (`.ts`, `.mts`) passait au niveau 1 | **fait** : niveau 2, ses types sont vérifiés avant la poussée | `_niveau-de-risque.mjs` |
| **Trouvé en plus** : 49 fichiers d'`appli/` que l'écran de l'arrosage charge (ses vues 3D de la nourrice et du robinet) passaient pour des maquettes | **fait** : ils prennent le niveau de l'écran qui les charge | `_rayon-impact.mjs` |
| **Trouvé en plus** : une suite qui écrit son adresse dans un gabarit (`${BASE}/…`) ne comptait pas. 21 écrans passaient pour n'avoir aucune suite, donc la batterie entière pour tout lot qui les touchait | **fait** : 70 écrans sur 94 ont leur suite, 52 avant ; aucun n'a perdu la sienne | `_suites-ciblees.mjs` |
| Trois suites gardaient leur adresse entre guillemets, avec une ligne qui disait pourquoi | la ligne avait été retirée, crue fausse ; **remise le 20 décembre** : ces suites ouvrent l'écran par `${BASE}${ECRAN}`, la constante reste la seule chaîne que le calcul y lit | trois suites `-e2e` |
| **Trouvé par la revue** : ce que le produit lit par son nom écrit en toutes lettres (`appli/visite-guidee.html` par `path.join(process.cwd(), …)`, `"/sw.js"` et onze autres fichiers de `public/`) passait au niveau 1 | **fait** : le graphe lit ces noms ; treize fichiers y gagnent un chargeur | `_rayon-impact.mjs` |
| **Trouvé par la revue** : `instrumentation.ts` et `sentry.server.config.ts`, compilés à la racine, passaient au niveau 1 | **fait** : tout fichier compilé que rien ne classe autrement vaut 2, où qu'il soit | `_niveau-de-risque.mjs` |
| Une planche que rien ne charge ni ne compile | reste au niveau 1 | |

## Ce qui a été fait autrement, et pourquoi

Le point demandait seulement les scripts de planche. En relisant la règle,
le trou de l'arrosage est apparu : même racine (le dossier décidait, pas ce
que le produit charge), et plus grave, puisqu'il touche un écran.

**Corrigé noir sur blanc** : la première version de ce document disait que
les vues 3D demanderaient la batterie entière, faute de suite sur l'écran des
dossiers d'arrosage. La suite existait ; c'est le calcul qui ne la voyait pas.
Corrigé, elles valent le niveau 2.

**L'audit du 20 décembre** (*« Pas de doublon ? »*) a trouvé deux
répétitions dans ce lot, et elles sont fondues :

| | |
|---|---|
| le rayon se calculait deux fois, une pour un fichier de `src/`, une pour un fichier chargé hors de `src/` | une seule mesure, `rayonDuFichier` |
| deux expressions lisaient un import, l'une voyait `new URL()`, l'autre non | une seule ; le graphe reste identique fichier par fichier sur tout le dépôt |

## Ce qui a été refusé

| | Ce qu'il aurait coûté |
|---|---|
| une liste des dossiers d'`appli/` que l'appli charge | elle oublierait le suivant, sans que rien le dise |
| tout `appli/` en outillage | les vues 3D au niveau 2, sans qu'aucune suite regarde l'écran |

## Ce que cela change pour lui

Un changement des vues 3D de l'arrosage joue désormais les suites de ses deux
écrans (niveau 2), au lieu de rien ; de même pour la visite guidée et le
service worker. Et 16 écrans de plus ne demandent plus la batterie entière
quand un lot les touche (70 contre 54 avec le calcul de `main`, mesurés le
20 décembre) : leurs suites suffisent.

## Ce que la correction a supprimé

La seconde mesure du rayon et la seconde lecture des imports (fondues en une),
la condition « `appli/` seul » sur un fichier compilé. Rien d'autre : le calcul
gagne ce qu'il ne voyait pas, il ne perd aucune des correspondances justes.

## Les preuves

| Contrôle | Ce qu'il tient | Vu rouge |
|---|---|---|
| `test-garde-fusion-main.ts` | un fichier chargé prend le rayon, les écrans et la gravité de qui le charge ; un fichier compilé vaut 2, à la racine comme dans `appli/` ; sur le vrai dépôt, la scène de la nourrice, l'image d'ambiance, la visite guidée, le service worker et le manifeste sont vus ; un nom qui ne désigne aucun fichier ne charge rien ; une adresse dans un gabarit se reconnaît, une adresse voisine non | oui : les quatre cas du 16 décembre, puis les deux de la revue (`instrumentation.ts` au niveau 1, la visite guidée sans chargeur), avant la correction |
| `test-apres-fusion`, `test-ce-qui-a-bouge`, `test-portee-batterie`, types, lint | rien d'autre n'a bougé | verts, rejoués après la fusion du 20 décembre |

**Batterie : jouée le 21 décembre avec la fusion des sessions 2, 3 et 8 (744 suites base sur 745, 264 navigateur sur 264, le rouge venu de la fusion et corrigé) ; la seconde, après les corrections de la revue de la fusion, verte aussi (745 sur 745, 264 sur 264) ; sur `main` le 21 décembre : `docs/lot-fusion-sessions-2-3-8.md`.**

## La demande

*« Ensuite code »*, sa réponse au troisième point ouvert du lot du fond : le calcul du niveau tenait les scripts des planches pour inertes.

Puis : *« on va jouer une seule batterie pour les 2 lots. Donc tu peux coder ce qu'il y a à coder, corriger ce qu'il y a à corriger, et une fois que tout est prêt, tu attends mon feu vert pour lancer une seule batterie. »*

Puis, le 20 décembre : *« Tout fonctionne ? Pas de rustine ? Pas de doublon ? Rien n'ai casser ailleurs ? »*

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers d'outillage de ce lot | `git diff --name-only origin/main...HEAD -- scripts/_niveau-de-risque.mjs scripts/_rayon-impact.mjs scripts/_suites-ciblees.mjs scripts/test-garde-fusion-main.ts scripts/test-fiche-client-d-aplomb-e2e.ts scripts/test-fiche-securite-e2e.ts scripts/test-micro-fiche-client-degage-e2e.ts` | 7 |
| fichiers hors de `src/` que `src/` charge, de proche en proche ou par leur nom | `node --input-type=module -e 'import{construireLeGraphe as g}from"./scripts/_rayon-impact.mjs";import{execSync as x}from"node:child_process";const G=g(".");console.log(x("git ls-files",{encoding:"utf8"}).trim().split("\n").filter(a=>!a.startsWith("src/")&&G.chargeurs(a).length).length)'` | 62 : 50 d'`appli/` (les vues 3D et la visite guidée), 12 de `public/` |
| écrans de l'appli, et ceux qu'une suite navigateur ouvre | `node --input-type=module -e 'import{suitesDesRoutes as s}from"./scripts/_suites-ciblees.mjs";import{routeDeLEcran as r}from"./scripts/_rayon-impact.mjs";import{execSync as x}from"node:child_process";const e=[...new Set(x("git ls-files src/app",{encoding:"utf8"}).split("\n").filter(f=>f.endsWith("/page.tsx")).map(r).filter(Boolean))];console.log(e.length,e.filter(a=>s(".",[a]).length).length)'` | 94, dont 70 ; 54 avec `_suites-ciblees.mjs` de `main` (la même commande sur `git show origin/main:scripts/_suites-ciblees.mjs`) |
| écrans qui avaient une suite avec le calcul de `main` et n'en ont plus, puis correspondances retirées | `git show origin/main:scripts/_suites-ciblees.mjs > scripts/.suites-de-main.mjs`, puis `node --input-type=module -e 'import{suitesDesRoutes as m}from"./scripts/.suites-de-main.mjs";import{suitesDesRoutes as s}from"./scripts/_suites-ciblees.mjs";import{routeDeLEcran as r}from"./scripts/_rayon-impact.mjs";import{execSync as x}from"node:child_process";const e=[...new Set(x("git ls-files src/app",{encoding:"utf8"}).split("\n").filter(f=>f.endsWith("/page.tsx")).map(r).filter(Boolean))];console.log(e.filter(a=>m(".",[a]).length&&!s(".",[a]).length).length,e.flatMap(a=>m(".",[a]).filter(t=>!s(".",[a]).includes(t))).length)'` (le fichier copié s'efface ensuite) | 0 écran ; 19 correspondances retirées : 5 de `/devis` (elles ouvrent `/devis-complet`), 13 de l'accueil (aucune n'écrit son adresse : l'ancien calcul prenait n'importe quel `"/…`), 1 de `/paysage/fiche` (elle ouvre `/paysage/fiches-securite`) |
| scripts qui emploient le calcul du niveau | `git grep -l -e neSExecutePas -e porteUneGravite -e chargeurs -e rayonDuFichier -- scripts` | 4 : `_niveau-de-risque.mjs`, `_rayon-impact.mjs`, `verifier-ce-qui-a-bouge.ts`, `test-garde-fusion-main.ts` |
| scripts qui emploient la recherche des suites d'un écran | `git grep -l -e suitesDeLaRoute -e _suites-ciblees -- scripts` | 7 |
| suites qui disent pourquoi leur adresse reste entre guillemets | `git grep -l "c'est ainsi que le calcul du niveau sait" -- scripts` | 8 |
| `path.join(process.cwd(), …)` dans `src/` | `git grep -n 'path.join(process.cwd()' -- src` | 19 : un seul désigne un fichier hors de `src/` en toutes lettres (la visite guidée) ; les autres, un dossier ou un nom fabriqué |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué |
|---|---|---|---|
| le graphe suit ce que `src/` charge hors de `src/` (`chargesHorsDeSrc`, `chargeurs`) | `git grep -n "new URL(" -- src` : les autres sont des adresses web, aucune ne désigne un fichier du dépôt | `git grep -l construireLeGraphe -- scripts` : 4 | `npx tsx scripts/test-garde-fusion-main.ts`, `test-apres-fusion.ts`, `test-ce-qui-a-bouge.ts`, `test-portee-batterie.ts` : verts |
| le graphe lit un nom écrit en toutes lettres (`nommésHorsDeSrc`) | `git grep -n 'path.join(process.cwd()' -- src` : 19, un seul vers un fichier hors de `src/` ; les photos de l'arrosage, nommées à l'exécution, ne se lisent pas (`TODO.md`) | `git grep -l construireLeGraphe -- scripts` : 4 | `test-garde-fusion-main.ts` (la visite guidée, le service worker, le manifeste vus ; un nom sans fichier ne charge rien), `test-ce-qui-a-bouge.ts`, `test-portee-batterie.ts` : verts |
| tout fichier compilé vaut 2 | `git ls-files` des `.ts`, `.tsx`, `.mts` hors de `src/`, `scripts/` et `appli/` : 4, dont 2 au plancher (`drizzle.config.ts`, `next.config.ts`) | `git grep -l evaluerLeLot -- scripts` : 8 | `test-garde-fusion-main.ts` (`instrumentation.ts`, `sentry.server.config.ts`, un `.mts` d'un dossier neuf : 2 ; une image que rien ne nomme : 1) : vert |
| une seule expression lit les imports (`DÉSIGNÉ`) | `git grep -n "matchAll(/(?:from" -- scripts` : 0 | `git grep -l construireLeGraphe -- scripts` : 4 | le graphe avant et après, fichier par fichier : identique (`cmp` des deux relevés, 16 décembre) |
| une seule mesure du rayon (`rayonDuFichier`) | `git grep -n "pointsAtteints(" -- scripts/_niveau-de-risque.mjs` : 2, dans la mesure elle-même | `git grep -l evaluerLeLot -- scripts` : 8, dont les deux contrôles avant fusion et avant livraison | `test-garde-fusion-main.ts`, `test-ce-qui-a-bouge.ts` verts ; les deux contrôles eux-mêmes : pas vérifié, la batterie les joue |
| `neSExecutePas` et `porteUneGravite` prennent le graphe | `git grep -n -e "neSExecutePas(" -e "porteUneGravite(" -- scripts` : chaque appel passe le graphe | `verifier-ce-qui-a-bouge.ts` : 1 appel | `test-ce-qui-a-bouge.ts` vert |
| une adresse se reconnaît aussi dans un gabarit (`_suites-ciblees.mjs`) | `git grep -l "c'est ainsi que le calcul du niveau sait" -- scripts` : 8 suites gardent leur constante, et c'est juste | `git grep -l -e suitesDeLaRoute -e _suites-ciblees -- scripts` : 7 | `test-garde-fusion-main.ts` ; 70 écrans couverts, aucun n'a perdu sa suite ; `npm run test:e2e -- --seulement "micro-fiche-client-degage,fiche-client-d-aplomb,fiche-securite-e2e"` : vertes, dans le passage seul du 20 décembre (5 suites sur 5, avec celles du logo) |

## La revue indépendante

Une revue pour les deux lots (le skill `revue-des-oublis`), quinze trouvailles ; celles de ce lot :

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| un fichier hors de `src/` que `src/` lit sans l'importer, `git grep -n 'process.cwd()' -- src` | `src/app/visite-guidee/route.ts:21` sert `appli/visite-guidee.html` ; le graphe ne le voyait pas, et `public/` non plus (`"/sw.js"`, le manifeste, des icônes) | **corrigé à la racine** : le graphe lit un nom écrit en toutes lettres ; deux cas rouges d'abord dans `test-garde-fusion-main.ts`, puis verts ; 13 fichiers gagnent un chargeur |
| les fichiers compilés hors d'`appli/`, `git ls-files` des `.ts` à la racine | `instrumentation.ts`, `sentry.server.config.ts` au niveau 1 | **corrigé** : la règle vaut pour tout fichier compilé ; l'`include` de `tsconfig.json` (`**/*.ts`, `**/*.tsx`, `**/*.mts`, `.cts` exclu) relu, la règle s'y aligne |
| les commentaires de contournement, `git grep -n "c'est ainsi que le calcul du niveau sait" -- scripts` | cinq suites de `main` justifient leur constante par le calcul du niveau | **écarté, la ligne dit vrai** : `test-mon-annee-e2e.ts:69` ouvre l'écran par `${BASE}${ECRAN}`, que le calcul ne lit pas ; la constante est la seule chaîne qu'il voit. Et en le relisant, l'erreur inverse de ce lot : il avait retiré cette ligne de trois suites, remise |
| le nombre d'écrans couverts, `grep -n '94, dont 70' docs/lot-niveau-des-fichiers-d-appli.md` | « 94, dont 70 » sans commande | **corrigé** : la commande, rejouée (94, 70 ; 54 avec le calcul de `main`) |
| les points ouverts d'un document voisin, `docs/lot-fond-sur-quelles-pages.md:96` | le troisième point, codé, n'était pas barré | **barré**, avec son renvoi : relu à `docs/lot-fond-sur-quelles-pages.md:96`, il est codé (`scripts/_niveau-de-risque.mjs`, la règle des fichiers compilés) |
| un commentaire qui dit quoi, `scripts/test-micro-fiche-client-degage-e2e.ts:37` | « Les deux visages. » | **réécrit** : la ligne des huit suites, qui dit pourquoi la constante reste ; relu, la suite attend l'accueil par `${BASE}${ACCUEIL}` (`scripts/test-micro-fiche-client-degage-e2e.ts:63`) et ouvre la page entière par `${BASE}${PAGE_ENTIERE}` (`:132`) |
| ce qu'elle n'a pas pu vérifier | les nombres 49, 94, 70 et 52 | rejoués par les commandes des inventaires : 50 d'`appli/` (49 et la visite guidée), 94, 70 ; 52 était la mesure du 16 décembre, 54 aujourd'hui avec le calcul de `main` |

## La mesure

- trouvé par la revue : 6 (sur 15 pour les deux lots ; les 9 autres sont dans `docs/lot-photos-debout-sur-le-papier.md`)
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert

| | Qui tranche |
|---|---|
| ~~La batterie~~ : jouée le 21 décembre avec la fusion des sessions 2, 3 et 8 (744 suites base sur 745, 264 navigateur sur 264, le rouge venu de la fusion et corrigé) ; la seconde, après les corrections de la revue de la fusion, verte aussi (745 sur 745, 264 sur 264) ; sur `main` le 21 décembre : `docs/lot-fusion-sessions-2-3-8.md` | ~~lui, son feu vert à la seconde~~ : donné, *« Oui mais pas de 3 eme batterie ! »* |
| Une photo de `public/` nommée à l'exécution (l'arrosage) reste au niveau 1 | outillage, quand une de ces photos devra changer (`TODO.md`) |
| `instrumentation.ts` à la racine : `next build` ne le cherche que sous `src/` (`node_modules/next/dist/build/index.js:699`), Sentry serveur ne tournerait pas en production | à confirmer, lot à part (`TODO.md`) |
