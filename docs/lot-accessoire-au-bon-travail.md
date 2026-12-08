# L'évacuation rangée sous le mauvais travail (8 décembre 2026)

## Ce qu'il a vu

Sa dictée : haie de cyprès, arrachage d'un olivier, évacuation des déchets de l'arrachage de l'olivier, taille d'un olivier, plantation, terrassement, arrosage, massif. Sur le devis, l'évacuation de l'olivier est sous **la haie de cyprès**.

## Verdict

| Point | Verdict | Fichier |
|---|---|---|
| D'où ça part | Le découpage en lignes posait toute évacuation ou broyage sur l'abattage, sinon sur **le premier travail dicté**, sans lire de quel travail elle parle. La haie était dictée la première. | `src/lib/lignes-vendables.ts` |
| La correction | L'accessoire rejoint le travail qu'il **nomme** (« arrachage », « olivier » lus dans son texte). S'il n'en nomme aucun, ou deux à égalité, il reste sur la ligne principale comme avant. | `src/lib/lignes-vendables.ts` |
| Ce qui ne bouge pas | Sa règle du 7 août : abattage, broyage, évacuation sur une ligne, la fente à part. « Bois », « déchets », « branches » ne désignent aucun travail. | `scripts/test-lignes-vendables.ts` |
| Les devis déjà écrits | Ne se réordonnent pas. La règle vaut pour les dictées à venir. | |

## Ce qui a été écarté, et pourquoi

Demander au modèle d'IA de dire à quel travail se rattache l'évacuation : une colonne de plus, une migration, et la lecture de secours (sans IA) n'aurait rien su ranger. La règle du code vaut pour les deux.

## Les contrôles

| | |
|---|---|
| `test-lignes-vendables.ts` | 4 cas neufs ; le sien vu **rouge** sur l'ancien code, puis vert |
| types, lint | verts |
| pansement, couches, code mort, tirets, libellé client, prestation structurée | verts |
| batterie complète (niveau 3) | **pas jouée : attend son « oui »** |

## Ce qui reste ouvert

- La ligne répète « Évacuation » puis « Évacuation des déchets de… » : le nom du travail, puis son détail qui le redit. Vu sur sa capture, pas traité dans ce lot.
- « Apport de terreau » sous « Création d'un massif » : rangé là comme la façon de faire du massif. Défendable ; à dire s'il le veut en ligne séparée.
