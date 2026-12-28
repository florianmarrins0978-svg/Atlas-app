# Planche : une porte pour son hivernage (26 décembre 2026)

## La demande

> Je trouve que la manière d'ajouter un hivernage à un client est un peu compliquée. Il faut savoir qu'il faut cliquer sur modifier les coordonnées pour ensuite ajouter le contrat d'hivernage. Est-ce qu'on peut pas faire une porte plus simple, plus visible?

La suite de sa demande (le devis accepté qui dit « arrosage automatique ») est un lot de code à part, sur la branche `claude/laughing-gauss-tl77wv`, avec son document de retour.

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| ajouter un hivernage passe par « Modifier ses coordonnées » | **vrai** : sur la fiche d'un client dont rien ne dit l'arrosage, aucune carte ne le demande ; la seule porte est la case « Arrosage automatique » des coordonnées, puis celle de l'hivernage, qui ne paraît qu'après | `src/app/clients/[id]/coordonnees/SesCoordonnees.tsx` (les deux cases) ; `ceQueLaFicheDit`, `src/lib/hivernage.ts`, rend `null` sans pièce ni contrat |
| une porte plus simple, plus visible | **deux dessinées, sur le vrai écran figé** | `appli/soignee/porte-de-l-hivernage.html`, en tête de `appli/essais.html` |
| une demande d'apparence se dessine d'abord | **planche faite, rien dans `src/`** | `CLAUDE.md` §3 bis ; `git diff --stat origin/main -- src` : vide |

Ce que la planche a supprimé : rien. Elle ne touche que `appli/` ; la porte se codera sur son choix.

## Ce que la planche montre

Figée sur la vraie fiche de M. Faucher (base de démonstration) par `appli/scripts/porte-de-l-hivernage/figer.mjs`, composée par `composer.mjs`.

| État | Ce qu'on voit |
|---|---|
| Aujourd'hui | la fiche, « Modifier ses coordonnées », la case « Arrosage automatique », celle de l'hivernage qui paraît alors, « Enregistrer » : quatre gestes, joués case après case |
| A | un quatrième geste « Hivernage », avec sa goutte, à côté de ses trois gestes : « Dernier devis », « Nouveau devis », « Contrat d’entretien » |
| B | une ligne « Ajouter son hivernage », avec sa goutte, sous son téléphone |

Les deux ouvrent la carte que la fiche pose déjà (« Vous faites son hivernage ? »), dont seule la ligne du haut change. **Son « Oui » y note les deux faits** : il a un arrosage automatique, et vous faites son hivernage. Avec le seul second, ni goutte ni carte ne paraîtraient pour un client dont rien ne dit l'arrosage. Après « Oui », la vraie carte de la saison (« Arrosage à hiverner », « Le prévoir », « C'est fait ») ; « Non » ne note rien.

## Ce que je recommande

- **A**, confiance moyenne : la porte est là où il cherche ce qu'il peut faire pour ce client, à côté de ses trois gestes, et se voit sans défiler. B se lit plus vite mais allonge la fiche d'une ligne pour tous ses clients, même ceux sans jardin arrosé.
- Ce qui me ferait changer d'avis : s'il ouvre la fiche surtout pour appeler, B est sous son pouce.

## Ce qui a été vérifié

| Contrôle | Résultat |
|---|---|
| chaque bouton de la planche répond | `node scripts/planche-figee/parcourir.mjs` : 23 gestes joués, 0 muet, 0 erreur, largeur 390 |
| les quatre gestes de A tiennent sur une ligne, la ligne de B se lit | regardé sur les images du parcours |
| ni tiret entre deux mots, ni point médian | `scripts/garde-tirets.mjs` sur la planche et `essais.html` : rien |
| aucune donnée réelle dans la page publiée | la base de démonstration seule (« bernard@exemple.fr », « 07 11 22 33 44 ») |

## Ce qui reste ouvert

| | Qui |
|---|---|
| ~~A, B, ou rien~~ | **sa réponse du 26 décembre 2026 : « La B »**, codée le 27 : `docs/lot-porte-de-l-hivernage.md` |
| ~~que le « Oui » de la porte note les deux faits à la fois~~ | **tranché avec la B** : son « Oui » note les deux, et son « Non » ne note rien tant que rien ne dit son arrosage, comme la planche l'écrit |
