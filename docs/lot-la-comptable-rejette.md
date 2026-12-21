# Votre comptable valide et rejette depuis son espace

Votre réponse du 15 décembre : *« il faut que la comptable puisse rejeter une ligne »*.

## Ce qui change

| Chez qui | Avant | Maintenant |
|---|---|---|
| **Votre comptable**, sous chaque dossier arrêté | trois fichiers et le .zip | un bouton de plus : **Vérifier ligne à ligne** |
| **Votre comptable**, dans ce bouton | rien, il fallait que vous lui envoyiez un lien | l'écran du lien : Valider, Rejeter avec sa raison, Renvoyer à corriger, la pièce à côté |
| **Vous**, dans Mes dossiers | ses rejets ne paraissaient que si un lien était parti | ses rejets paraissent dès qu'elle en pose un, au même endroit, avec les mêmes gestes pour y répondre |
| **Vous**, sur une ligne d'un dossier arrêté | « Elle ne change plus, sauf si votre comptable la rejette » | c'est vrai aussi quand elle la rejette depuis son espace |

Son adresse, au renvoi, est celle de sa connexion : elle ne la retape pas.

## Ce qui a été décidé sans vous, et pourquoi

| Décision | Ce qu'elle évite |
|---|---|
| **Un seul écran pour le lien et pour son espace** | deux écrans qui finiraient par montrer deux pièces différentes pour la même ligne |
| **Ses verdicts sont ceux du lien, rangés par dossier** | qu'un rejet posé d'un côté soit invisible de l'autre ; vous lisez tout au même endroit |
| **Pas de « Terminer et signer » depuis son espace** | l'attestation se signe sur le lien, qui la range et la sert ; la porter dans son espace est un autre travail (ci-dessous) |
| **Le dossier en cours ne se vérifie pas** | un verdict porte sur une ligne telle qu'un arrêt l'a figée ; une ligne qui bouge encore n'a rien à valider |
| **Sa pièce s'ouvre par la route qu'elle a déjà** (celle de la recherche) | une seconde route, donc une seconde règle pour décider de ce qu'elle a le droit d'ouvrir |
| **Aucune migration** | les règles d'isolation de la base suivent déjà le client que sa connexion ouvre |

## Comment c'est éprouvé

| Suite | Ce qu'elle tient | Résultat |
|---|---|---|
| `test-acces-comptables-db.ts` | elle valide puis rejette, vous lisez son rejet et sa raison, elle renvoie avec son adresse, la ligne se débloque pour vous puis se refige quand elle retire son rejet ; six refus : la ligne d'un autre dossier, le dossier d'un autre client par chacun des deux accès, l'accès d'une autre comptable, un dossier inventé, une connexion inventée ; plus rien après un retrait | 31 sur 31 |
| les mêmes, cassées exprès | trois erreurs glissées dans le code (le patron ne voit plus, une ligne hors du dossier passe, l'adresse se perd au renvoi) : chacune fait rougir la suite | rouges, comme il faut |
| `test-verification-comptable-db.ts`, `test-retour-comptable-db.ts`, `test-attestation-comptable-db.ts` | le lien n'a pas bougé | 13, 7 et 8 sur autant |
| `test-actions-gardees-db.ts` | ses deux actions disent quelle garde les tient (sa connexion, relue à chaque appui) | vert |
| `test-acces-comptable-e2e.ts` | le parcours dans un vrai navigateur : le bouton, le rejet, le renvoi sans adresse à taper, et vous qui lisez le rejet dans Mes dossiers | écrite, jouée par la batterie commune |

La batterie complète n'a pas été jouée par moi : elle est commune aux trois sessions, sur votre consigne.

## Ce qui reste ouvert

| Point | Qui |
|---|---|
| ~~« 1 ligne corrigée depuis votre rejet » dans « Nouveau depuis votre passage »~~ fait le 16 décembre (`docs/lot-la-comptable-signe.md`) | moi |
| ~~Signer l'attestation depuis son espace~~ vous avez répondu oui le 16 décembre ; fait (`docs/lot-la-comptable-signe.md`) | moi |
| Regarder l'écran pour de bon | la batterie commune le joue ; je n'ai pas lancé de serveur ici sans votre accord |
