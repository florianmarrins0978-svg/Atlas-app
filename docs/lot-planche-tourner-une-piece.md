# Tourner une pièce : la planche (21 décembre 2026)

## La demande

> Dans ce cas, il faut mettre la possibilité de les tourner. Ou alors, pourquoi on pourrait pas autoriser de les importer plusieurs fois?

puis

> Code le redressement et fait la planche pas de batterie

Le redressement des pièces que l'étiquette du téléphone a couchées est un lot de code, sur sa branche (`docs/lot-redresser-les-pieces-couchees.md`). Ce lot-ci est la planche du geste, pour le cas que le redressement ne voit pas.

## Ce qui est livré

- `appli/soignee/tourner-une-piece.html`, lien dans `appli/essais.html` : les VRAIS écrans figés de la démonstration. La fiche d'un client, la feuille de la pièce (Télécharger, Ouvrir, Partager), puis la visionneuse.
- Seul le changement s'ajoute : « Tourner », au-dessus de la page, dans la forme de « Tout remettre » que la visionneuse peint déjà. Chaque appui tourne la page d'un quart dans le sens des aiguilles ; la pièce reste ainsi.
- La pièce posée est une facture inventée (« Négoce Démo »), photographiée de côté sans étiquette : le cas que rien ne permet de redresser seul.
- Les scripts : `appli/scripts/tourner-une-piece/figer.mjs` (pose la pièce chez un client de la démonstration, l'ouvre comme lui, fige) et `composer.mjs` (ajoute « Tourner »).

## Ce que le lot a supprimé

Rien : une planche ne touche pas `src/`, et aucun script de planche n'existait pour cet écran.

## Ce qui a été fait autrement, et pourquoi

- **« Tourner » dans la visionneuse, pas dans la feuille de la pièce.** Dans la feuille, il tournerait une pièce qu'il ne voit pas ; dans la visionneuse, il la voit couchée et la voit se redresser.
- **Pas de bouton « Enregistrer » après le tour.** Chaque appui garde la pièce : un geste de moins, et une pièce importée n'est pas un document qu'il émet.
- **Importer deux fois** n'est pas dessiné : la pièce couchée resterait à côté de la droite, et aucun geste ne supprimait alors une pièce seule (il existe depuis le soir même, `ARCHITECTURE.md` §740).
- **Pièce importée seule** : un devis ou une facture de Cause sort debout, et un document émis ne se retouche pas.
- **Le « Issue » du serveur de développement** sur les captures figées : un avertissement du mode développement (`eval` refusé par la politique de contenu, lu dans la console à l'accueil et sur la fiche), absent de la planche.

## Les contrôles

- Parcours de la planche à 390 px (`node scripts/planche-figee/parcourir.mjs … '[data-atlas="piece-ouvrir"]=>visionneuse' '[data-tourner]=>visionneuse' '[data-tourner]=>visionneuse' 'header a=>feuille'`) : chaque geste arrive où il doit, « gestes sans mot ni réponse : 0 », « erreurs : aucune ».
- Regardé à l'écran : couchée à l'ouverture, debout au premier appui, en paysage au second.

## Ce qui reste ouvert, et qui le tranche

- Lui : le geste, sa place, ses mots. Puis le code (`TODO.md`, « TOURNER UNE PIÈCE IMPORTÉE »).
