# Chez votre comptable, chercher une pièce sur tout l'exercice

15 décembre 2026. Votre consigne : *« continue de faire ce qu'il reste à faire »*. Votre planche du 8 décembre (`appli/soignee/comptable-acces.html`) le prévoyait : *« une recherche sur tout l'exercice : un numéro de facture, un nom, un montant. C'est par le montant qu'un comptable cherche une pièce. »*

## Ce qui change chez elle

Sur la page d'un client, sous les exercices, un champ : « Une pièce, un montant, un nom ». Dès qu'elle écrit, ce qu'elle trouve prend la place des dossiers ; elle efface, ils reviennent.

| Elle tape | Elle trouve |
|---|---|
| `1250`, `1 250,00 €` ou `1250.00` | les pièces de 1 250 € (1 250,00 €, 1 250,40 €), dépense comme rentrée |
| `0012` ou `2026-0012` | la facture n° 2026-0012 |
| `leroy`, `élagage` | la ligne de banque, ou sa pièce (« ticket LEROY MERLIN »), sans se soucier des accents ni des capitales |
| `zzzz` | « Rien sur cet exercice » |

Elle cherche dans **tout l'exercice choisi** : le dossier en cours (si vous le lui montrez) et chaque dossier arrêté. Les plus récentes d'abord, trente au plus, et le titre le dit quand il y en a davantage. **Chaque pièce trouvée s'ouvre** à côté, y compris celle d'un dossier déjà arrêté.

## Ce qui la protège

| | Pourquoi |
|---|---|
| **Une pièce ne s'ouvre que par son dossier** | l'adresse dit le dossier (en cours, ou un dossier arrêté) ; la ligne demandée doit être dans la liste de CE dossier. Une ligne d'un autre client, d'un autre dossier, ou un dossier inventé rendent « introuvable » |
| **Votre réglage tient toujours** | « Les dossiers arrêtés seulement » : la recherche ne parcourt plus que les dossiers arrêtés, et la pièce du dossier en cours ne s'ouvre plus |
| **Rien ne s'écrit à votre journal** | elle regarde ; le journal dit ce qu'elle télécharge |

## Ce qui a été décidé sans vous, et pourquoi

| Décision | Ce qu'elle évite |
|---|---|
| **« 1250 » ne trouve pas 12 500 €.** La planche cherchait par le début du nombre ; un montant se compare désormais par ses euros, puis ses centimes | une recherche par le montant qui rend des pièces dix fois plus grosses ne sert plus à trouver une pièce |
| Le champ n'apparaît que si l'exercice a au moins une pièce | un champ qui ne peut répondre que « Rien » |
| Tout l'exercice se charge avec la page, et la recherche se fait à chaque lettre sur le téléphone | relire tous les dossiers au serveur à chaque lettre tapée |

## Comment c'est éprouvé

| Suite | Ce qu'elle tient |
|---|---|
| `test-acces-comptable.ts` | la règle : un montant par ses euros (ni 12 500 € ni 125 € pour « 1250 »), le signe ignoré, le numéro, le nom sans accents, l'ordre, le titre. **Rouge avant** (28 sur 28 après) |
| `test-acces-comptables-db.ts` | la recherche lit le dossier en cours ET le dossier arrêté ; la pièce de novembre s'ouvre par son dossier et par lui seul ; un dossier d'un autre client, inventé, un autre exercice, un autre comptable, une session inventée, un accès retiré : rien. **Rouge** quand la route ignore le dossier demandé (26 sur 26 après) |
| `test-acces-comptable-e2e.ts` | dans un vrai navigateur : un nom, un montant, « Rien », l'effacement qui rend les dossiers ; la pièce trouvée a la même adresse que depuis le dossier en cours |

**La batterie entière** : voir plus bas, une fois jouée.

## Ce qui reste, et qui le tranche

| | Qui |
|---|---|
| **Un règlement retiré après l'arrêt du dossier qui l'a rangé** : une écriture d'annulation au dossier suivant (ma recommandation), ou un refus. Toujours en attente de votre choix (`docs/lot-dossier-arrete-fige.md`) | **vous** |
| Le reste du lot B chez votre comptable : « Nouveau depuis votre passage », le dossier en .zip, le dossier de clôture | Cause, votre planche du 8 décembre est déjà validée |
