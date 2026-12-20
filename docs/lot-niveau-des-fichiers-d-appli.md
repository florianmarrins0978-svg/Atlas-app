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
| Trois suites recopiaient leur adresse entre guillemets pour être vues | leur commentaire, devenu faux, est retiré | trois suites `-e2e` |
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
écrans (niveau 2), au lieu de rien. Et 18 écrans de plus ne demandent plus la
batterie entière quand un lot les touche : leurs suites suffisent.

## Les preuves

| Contrôle | Ce qu'il tient | Vu rouge |
|---|---|---|
| `test-garde-fusion-main.ts` | un fichier chargé prend le rayon, les écrans et la gravité de qui le charge ; un script compilé vaut 2 ; sur le vrai dépôt, la scène de la nourrice et l'image d'ambiance sont vues ; une adresse dans un gabarit se reconnaît, une adresse voisine non | oui, les quatre cas, avant la correction |
| `test-apres-fusion`, `test-ce-qui-a-bouge`, `test-portee-batterie`, types, lint | rien d'autre n'a bougé | verts, rejoués après la fusion du 20 décembre |

**Batterie : pas encore jouée.** Une seule pour les deux lots, à son feu vert.

## La demande

*« Ensuite code »*, sa réponse au troisième point ouvert du lot du fond : le calcul du niveau tenait les scripts des planches pour inertes.

Puis : *« on va jouer une seule batterie pour les 2 lots. Donc tu peux coder ce qu'il y a à coder, corriger ce qu'il y a à corriger, et une fois que tout est prêt, tu attends mon feu vert pour lancer une seule batterie. »*

Puis, le 20 décembre : *« Tout fonctionne ? Pas de rustine ? Pas de doublon ? Rien n'ai casser ailleurs ? »*

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers d'outillage de ce lot | `git diff --name-only origin/main...HEAD -- scripts/_niveau-de-risque.mjs scripts/_rayon-impact.mjs scripts/_suites-ciblees.mjs scripts/verifier-ce-qui-a-bouge.ts scripts/test-garde-fusion-main.ts scripts/test-fiche-client-d-aplomb-e2e.ts scripts/test-fiche-securite-e2e.ts scripts/test-micro-fiche-client-degage-e2e.ts` | 8 |
| fichiers d'`appli/` que `src/` charge, de proche en proche | `node -e 'import("./scripts/_rayon-impact.mjs").then(({construireLeGraphe})=>{const g=construireLeGraphe(".");const f=require("child_process").execSync("git ls-files appli",{encoding:"utf8"}).trim().split("\n");console.log(f.filter((x)=>g.chargeurs(x).length).length)})'` | 49 |
| écrans de l'appli, et ceux qu'une suite navigateur ouvre | `suitesDesRoutes` sur chaque `page.tsx` de `src/app` (le script est cité dans `ARCHITECTURE.md` §738 ; rejoué le 20 décembre) | 94, dont 70 (52 avant le lot) |
| scripts qui emploient le calcul du niveau | `git grep -ln 'neSExecutePas\|porteUneGravite\|chargeurs\|rayonDuFichier' -- scripts` | 3 : `_niveau-de-risque.mjs`, `_rayon-impact.mjs`, `verifier-ce-qui-a-bouge.ts`, plus la suite `test-garde-fusion-main.ts` |
| scripts qui emploient la recherche des suites d'un écran | `git grep -ln 'suitesDeLaRoute\|_suites-ciblees' -- scripts` | 7 |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué |
|---|---|---|---|
| le graphe suit ce que `src/` charge hors de `src/` (`chargesHorsDeSrc`, `chargeurs`) | `git grep -n "new URL(" -- src` : les autres sont des adresses web, aucune ne désigne un fichier du dépôt | `git grep -ln 'construireLeGraphe' -- scripts` : 4 | `npx tsx scripts/test-garde-fusion-main.ts`, `test-apres-fusion.ts`, `test-ce-qui-a-bouge.ts`, `test-portee-batterie.ts` : verts |
| une seule expression lit les imports (`DÉSIGNÉ`) | `git grep -n "matchAll(/(?:from" -- scripts` : 0 | `git grep -ln 'construireLeGraphe' -- scripts` : 4 | le graphe avant et après, fichier par fichier sur `src/` et `appli/` : identique (`cmp` des deux relevés) |
| une seule mesure du rayon (`rayonDuFichier`) | `git grep -n "pointsAtteints(" -- scripts/_niveau-de-risque.mjs` : 2, dans la mesure elle-même | `git grep -ln 'evaluerLeLot' -- scripts` : 8, dont les deux contrôles avant fusion et avant livraison | `test-garde-fusion-main.ts`, `test-ce-qui-a-bouge.ts` verts ; `npm run niveau` rend le même verdict (niveau 3, rayon de 114) ; les deux contrôles eux-mêmes : pas vérifié, la batterie les joue |
| `neSExecutePas` et `porteUneGravite` prennent le graphe | `git grep -n "neSExecutePas(\|porteUneGravite(" -- scripts` : 3 appels, chacun passe le graphe | `verifier-ce-qui-a-bouge.ts` : 1 appel | `test-ce-qui-a-bouge.ts` vert |
| une adresse se reconnaît aussi dans un gabarit (`_suites-ciblees.mjs`) | `git grep -n "adresse que la batterie sait lire" -- scripts` : 0, les trois commentaires de contournement retirés | `git grep -ln 'suitesDeLaRoute\|_suites-ciblees' -- scripts` : 7 | `test-garde-fusion-main.ts` (une adresse dans un gabarit se reconnaît, une adresse voisine non) ; 70 écrans couverts, aucun n'a perdu sa suite |

## La revue indépendante

REVUE_A_REMPLIR

## La mesure

- trouvé par la revue : N_REVUE
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert

| | Qui tranche |
|---|---|
| La batterie des deux lots | lui, son feu vert |
