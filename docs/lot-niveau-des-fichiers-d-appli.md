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

## Ce qui reste ouvert

| | Qui tranche |
|---|---|
| La batterie des deux lots | lui, son feu vert |
