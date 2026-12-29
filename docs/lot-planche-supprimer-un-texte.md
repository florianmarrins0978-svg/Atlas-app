# Planche : supprimer un texte (27 décembre 2026)

## La demande

> 2 oui

Sa réponse à la seconde question de la livraison du lot 1 de « Reprendre son devis » (`docs/lot-forme-cause-toutes-les-phrases.md`, sur la branche `claude/pensive-noether-enq6ik`) : « Un texte se retire avec son interrupteur, mais ne se supprime pas. Éteint avec ses mots, il compte toujours dans les 6. Une vraie suppression avec retour arrière se dessine d'abord aussi. Tu la veux ? »

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| une vraie suppression | **dessinée** : « Supprimer le texte », sous les outils du texte choisi | `appli/soignee/supprimer-un-texte.html`, en tête de `appli/essais.html` |
| un texte éteint se supprime aussi | **dessiné** : choisi, il n'ouvre que « Supprimer le texte » (aujourd'hui, choisi, il n'ouvre rien : ses outils ne s'ouvrent que s'il est allumé, `t.visible && pris`, `PlacerClient.tsx:1298` sur la branche du lot 1) | l'étape « Le texte éteint » |
| supprimé, il libère sa place parmi les six | **dessiné** : il quitte la page et ne compte plus (`TEXTES_AU_PLUS`, `src/lib/places-du-papier.ts`) | le vrai écran figé sans lui (`figer.mjs`, « sans-la-verte », « sans-l-eteint ») |
| avec retour arrière | **dessiné** : sa ligne reste, ses mots barrés dans leur police, et « Remettre » à la place de l'interrupteur ; « Remettre » le rend tel qu'il était (mots, police, couleur, place) | sa règle du 24 décembre 2026 : « Il faut pouvoir faire marche arrière à chaque fois » |
| jusqu'à quand « Remettre » | **jusqu'à « Valider le devis »**, même après être sorti de l'écran ; validé, la suppression est définitive | le message de « Valider le devis » sur la planche |
| rien dans `src/` | **planche faite, rien codé** | `CLAUDE.md` §3 bis ; `git diff --stat origin/main -- src` : vide |

Ce que la planche a supprimé : rien. Elle ajoute une planche ; « Reprendre son devis » reste telle qu'il l'a validée.

## Ce que la planche montre

Figée par `appli/scripts/supprimer-un-texte/figer.mjs` sur la base de démonstration, contre l'écran de la branche du lot 1 (plusieurs textes, chacun sa ligne : pas encore sur `main`), composée par `composer.mjs`. Trois textes posés : « Jardins et terrasses » en tête, la phrase verte sous les lignes, « Devis gratuit sous 48 heures » éteint.

| Étape | Ce qu'on voit |
|---|---|
| La phrase verte | choisie, ses outils ouverts, puis « Supprimer le texte » en terre cuite (la couleur des gestes qui retirent, `colors.alert`). Touché : elle quitte la page, sa ligne reste barrée avec « Remettre », la page ne remonte pas. « Remettre » la rend, choisie, ses outils ouverts |
| Le texte éteint | choisi, seul « Supprimer le texte » s'ouvre sous lui. Touché : sa ligne barrée avec « Remettre » ; « Remettre » le rend, toujours éteint |

## Ce qui a été fait autrement que demandé, et pourquoi

| | Pourquoi |
|---|---|
| **« Remettre » dure jusqu'à « Valider le devis »**, pas seulement le temps de l'écran | un brouillon se garde quand il sort de l'écran (`reglerUnDocument`) ; une suppression qui ne se remettrait plus après un aller et retour serait sans retour. Au code, le brouillon garde donc le texte supprimé jusqu'à « Valider » |
| **pas de question « Supprimer ce texte ? »** | « Remettre » est là ; une question en plus serait un geste de plus pour rien |

## Ce qui a été vérifié

| Contrôle | Résultat |
|---|---|
| chaque bouton de la planche répond | `node scripts/planche-figee/parcourir.mjs` : 8 gestes joués (Supprimer, Remettre, Supprimer, Valider le devis, l'étape du texte éteint, Supprimer, Remettre, l'étape de la phrase verte), 0 état inattendu, 0 muet, 0 erreur, largeur 390 |
| ce qu'on voit | regardé : la phrase choisie et « Supprimer le texte » ; sa ligne barrée et « Remettre », la page sans elle ; le texte éteint choisi ; sa ligne barrée |
| ni tiret entre deux mots, ni point médian | `garde-tirets.mjs` sur la planche, `essais.html`, les scripts, ce document et `CHANGELOG.md` : rien |
| aucune donnée réelle dans la page publiée | la base de démonstration, le logo inventé d'« Atelier Démo » (`appli/scripts/logo-a-sa-place/logo-demo.svg`), des textes inventés |

## Ce qui reste ouvert

| | Qui |
|---|---|
| ~~choisir la planche, ou la corriger~~ choisie le 27 décembre 2026 (« oui ça me va ») | lui |
| ~~le code~~ codé le 27 décembre 2026 sur la branche du lot 1 (`docs/lot-supprimer-un-texte.md`) ; `main` attend sa batterie | la session |
