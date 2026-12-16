# Le niveau d'un fichier d'appli (16 décembre 2026)

**Sa réponse :** *« Ensuite code »*, au troisième point ouvert du lot du fond.

`ARCHITECTURE.md` §709. Lot d'outillage, à part : il ne touche pas
l'application.

---

## Ce qui est livré

| Point | Verdict | Où |
|---|---|---|
| Un script de planche que tsc compile (`.ts`, `.mts`) passait au niveau 1 | **fait** : niveau 2, ses types sont vérifiés avant la poussée | `_niveau-de-risque.mjs` |
| **Trouvé en plus** : 49 fichiers d'`appli/` que l'écran de l'arrosage charge (ses vues 3D de la nourrice et du robinet) passaient pour des maquettes | **fait** : ils prennent le niveau de l'écran qui les charge | `_rayon-impact.mjs` |
| Une planche que rien ne charge ni ne compile | reste au niveau 1 | |

## Ce qui a été fait autrement, et pourquoi

Le point demandait seulement les scripts de planche. En relisant la règle,
le trou de l'arrosage est apparu : même racine (le dossier décidait, pas ce
que le produit charge), et plus grave, puisqu'il touche un écran.

## Ce qui a été refusé

| | Ce qu'il aurait coûté |
|---|---|
| une liste des dossiers d'`appli/` que l'appli charge | elle oublierait le suivant, sans que rien le dise |
| tout `appli/` en outillage | les vues 3D au niveau 2, sans qu'aucune suite regarde l'écran |

## Ce que cela change pour lui

Un changement des vues 3D de l'arrosage demande désormais la batterie entière :
aucune suite navigateur n'ouvre l'écran des dossiers d'arrosage. C'est ce
qu'aurait déjà demandé un changement de l'écran lui-même.

## Les preuves

| Contrôle | Ce qu'il tient | Vu rouge |
|---|---|---|
| `test-garde-fusion-main.ts` | un fichier chargé prend le rayon, les écrans et la gravité de qui le charge ; un script compilé vaut 2 ; sur le vrai dépôt, la scène de la nourrice et l'image d'ambiance sont vues | oui, les trois cas, avant la correction |
| `test-apres-fusion`, `test-ce-qui-a-bouge`, `test-portee-batterie`, types, lint | rien d'autre n'a bougé | verts |

**Contrôle du niveau 2 (`verifier:avant-fusion`) : pas encore joué.** Il vide
la base d'essai : il attend son « oui ».

## Ce qui reste ouvert

| | Qui tranche |
|---|---|
| Le contrôle du niveau 2 | lui, son « oui » |
| Une suite navigateur pour l'écran des dossiers d'arrosage | à écrire, en lot à part ; elle rendrait le niveau 2 aux vues 3D |
