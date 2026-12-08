# La dictée qui range et rédige mal (8 décembre 2026)

Deux corrections d'un même sujet, une seule batterie à venir.

## 1. L'évacuation rangée sous le mauvais travail

### Ce qu'il a vu

Sa dictée : haie de cyprès, arrachage d'un olivier, évacuation des déchets de l'arrachage de l'olivier, taille d'un olivier, plantation, terrassement, arrosage, massif. Sur le devis, l'évacuation de l'olivier est sous **la haie de cyprès**.

### Verdict

| Point | Verdict | Fichier |
|---|---|---|
| D'où ça part | Le découpage en lignes posait toute évacuation ou broyage sur l'abattage, sinon sur **le premier travail dicté**, sans lire de quel travail elle parle. La haie était dictée la première. | `src/lib/lignes-vendables.ts` |
| La correction | L'accessoire rejoint le travail qu'il **nomme** (« arrachage », « olivier » lus dans son texte). S'il n'en nomme aucun, ou deux à égalité, il reste sur la ligne principale comme avant. | `src/lib/lignes-vendables.ts` |
| Ce qui ne bouge pas | Sa règle du 7 août : abattage, broyage, évacuation sur une ligne, la fente à part. « Bois », « déchets », « branches » ne désignent aucun travail. | `scripts/test-lignes-vendables.ts` |
| Les devis déjà écrits | Ne se réordonnent pas. La règle vaut pour les dictées à venir. | |

### Ce qui a été écarté, et pourquoi

Demander au modèle d'IA de dire à quel travail se rattache l'évacuation : une colonne de plus, une migration, et la lecture de secours (sans IA) n'aurait rien su ranger. La règle du code vaut pour les deux.

## 2. Une phrase pas très professionnelle devient un libellé de devis

| Point | Verdict | Fichier |
|---|---|---|
| D'où ça part | La règle de rédaction existait pour la dictée faite depuis le devis, **pas** pour la dictée d'un chantier neuf. Selon l'endroit, le libellé était rédigé ou laissé au hasard. | `retouches-devis-service.ts`, `extraction-service.ts` |
| La correction | La règle vit une fois, lue par les deux dictées. « faut virer l'olivier qu'est crevé » doit donner « Arrachage d'un olivier mort ». | `src/lib/rediger-un-libelle.ts` |
| La limite | La tournure change, le sens non : aucun mot technique ajouté. | même fichier |
| Ce qu'il tape au clavier | Jamais réécrit. | |
| Le vrai rendu | **Non éprouvé ici** (pas de clé d'IA) : à juger en dictant sur son espace. | |

## 3. « Évacuation » puis « Évacuation des déchets de… »

| Point | Verdict | Fichier |
|---|---|---|
| D'où ça part | La fonction qui écrit la ligne (le nom, puis le détail dessous) refusait un détail déjà dans le nom, jamais un nom déjà dans le détail. | `src/lib/detail-de-la-ligne.ts` |
| La correction | Un détail qui redit le nom en entier puis le prolonge prend sa place. Ta ligne devient « Arrachage d'un olivier », puis « Évacuation des déchets de l'arrachage de l'olivier. ». | même fichier |
| Pourquoi pas dans la consigne de l'IA | Le code doit assembler proprement quoi que l'IA réponde. | |

## Les contrôles

| | |
|---|---|
| `test-lignes-vendables.ts` | 4 cas neufs ; le sien vu **rouge** sur l'ancien code, puis vert |
| `test-detail-de-la-ligne.ts` | 4 cas neufs ; **rouge** (2 cas) avant, vert après |
| `test-rediger-un-libelle.ts` | neuf ; **rouge** (3 cas) avant, vert après |
| consignes de l'IA (unités, métier, emplacements, retouches, troncature, lecture de la dictée), flèches | verts |
| `test-transcription-simulee` | pas joué : il demande la base |
| types, lint | verts |
| pansement, couches, code mort, tirets, libellé client, prestation structurée | verts |
| batterie complète (niveau 3) | **pas jouée, sur sa consigne** |

## 4. Le lien dit par l'IA (suite, codée le 8 décembre, pas sur `main`)

| Point | Verdict | Fichier |
|---|---|---|
| D'où ça part | L'IA comprenait à quel travail l'évacuation servait ; rien ne gardait ce lien. Le code le retrouvait par les mots. | |
| La correction | L'IA écrit le nom du travail servi ; la confirmation en fait un lien en base ; le devis le suit d'abord. | `accessoire-et-son-travail.ts`, `brouillon-service.ts`, `lignes-vendables.ts` |
| La base | Une colonne vide ajoutée (migration 0218). Rien de réécrit, rien d'effaçable. Le travail supprimé, l'évacuation perd son lien, sans erreur. | `drizzle/0218_l_accessoire_et_son_travail.sql` |
| Ce qui n'est pas prouvé | La suite en base n'a pas tourné (elle vide la base) ; le vrai modèle n'a pas été entendu (pas de clé ici). | `test-accessoire-lie-db.ts` |

## Ce qui reste ouvert

- « Apport de terreau » sous « Création d'un massif » : rangé là comme la façon de faire du massif. Défendable ; à dire s'il le veut en ligne séparée.
