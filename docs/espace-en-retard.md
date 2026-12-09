# Pourquoi ton espace avait 332 versions de retard

9 décembre 2026. Ta question : *« comment ça se fait qu'il y a 332 versions de retard ? »*

## Ce qui se passait

Ton espace servait le code du **4 décembre au soir**. Il n'avait plus rien récupéré depuis.

À chaque allumage, deux programmes vont chercher le code sur GitHub **à la même seconde** :

| | Ce qu'il fait |
|---|---|
| la fiche | dit où en est ton espace |
| la mise à jour | récupère le code neuf |

Les deux écrivaient au même endroit. Git n'en laisse passer qu'un : l'autre est refusé. Quand le refusé était la mise à jour, ton espace gardait l'ancien code jusqu'au prochain allumage, qui rejouait la même course.

Et la mise à jour disait **« le dépôt distant n'a pas pu être joint »**, ce qui était faux : GitHub répondait, la fiche venait de le joindre.

## Ce qui est corrigé

| Point | Verdict | Où |
|---|---|---|
| La fiche n'écrit plus là où la mise à jour écrit | **corrigé à la racine** | `scripts/_regard-amont.mjs`, `scripts/diagnostiquer-espace.mjs` |
| Un refus dit sa vraie raison | **corrigé** : « un autre programme récupérait le code au même moment » | `.devcontainer/mettre-a-jour.sh` |
| L'erreur exacte de git est gardée | **corrigé** : dans le journal de ton espace | `.devcontainer/mettre-a-jour.sh` |
| Un test qui rejoue la course | **vu rouge, puis vert** | `scripts/test-mise-a-jour-espace.ts` |

## Ce qui est prouvé, et ce qui ne l'est pas

La course est **reproduite ici** : deux recherches lancées ensemble, l'une perd trente fois sur trente. Chez toi, l'erreur de git était jetée : c'est la seule cause qui explique les deux phrases de ta fiche, mais elle n'a pas été lue dans ton journal. La prochaine fois, elle y sera.

## Ce qui a été écarté

| | Pourquoi |
|---|---|
| Lancer la fiche après la mise à jour | elle a été avancée exprès le 27 octobre, pour parler même quand une étape bloque |
| Réessayer la mise à jour en boucle | la course resterait, plus rare et cachée |

## Ce qui reste

| | Qui |
|---|---|
| Le contrôle avant fusion (il joue les suites base) | ton « oui » |
| Pousser sur `main` | moi, une fois vert |
| **Ton espace** : il porte encore l'ancienne fiche. Rallume-le ; si la fiche dit encore du retard, touche « Chercher les dernières corrections » dans Réglages. Une seule fois suffit | toi |
