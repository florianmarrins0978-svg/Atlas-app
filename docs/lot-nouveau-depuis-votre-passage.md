# Chez votre comptable, « Nouveau depuis votre passage »

15 décembre 2026. Votre consigne : *« continue de faire ce qu'il reste à faire »*. Votre planche du 8 décembre (`appli/soignee/comptable-acces.html`) : *« En haut, ce qui a bougé depuis son dernier passage : le mois en cours qui avance, le mois que vous venez d'arrêter. Elle n'a plus à chercher ce qui a changé. »*

## Ce qui change chez elle

| Où | Ce qu'elle lit |
|---|---|
| **Sa liste de clients** | sous un client où quelque chose a bougé : « 2 nouveautés depuis votre passage. » ; sinon, la ligne d'avant (le compte de ses dossiers) |
| **En haut de la page du client** | « Nouveau depuis votre passage », puis une ligne par nouveauté |
| la ligne « En cours » | « 6 pièces ajoutées, 3 lignes sans pièce. » ; elle ouvre le dossier en cours |
| la ligne d'un dossier arrêté depuis | « Du 1ᵉʳ novembre 2026 au 30 novembre 2026 », « Arrêté le 3 décembre 2026. » ; elle mène à sa carte, avec ses fichiers et son .zip |

La première fois qu'elle ouvre un client, rien n'est « nouveau » : tout l'est.

## Ce qu'est un passage

Une **séance** : ses ouvertures de la page à moins de deux heures d'intervalle. Ce qui est nouveau l'est depuis la fin de sa séance d'avant, et le reste tant qu'elle travaille. Sans cela, « Nouveau » disparaissait dès qu'elle ouvrait « En cours » et revenait, au moment même où elle s'en servait.

## Ce qui compte comme nouveau

| | |
|---|---|
| **Une pièce ajoutée au dossier en cours** | une facture émise, un avoir, ou une ligne de banque reliée à sa pièce (ticket, facture reçue, facture hors de Cause), depuis son passage |
| **Ce qui n'en est pas une** | une ligne justifiée par un motif ou un ticket perdu : il n'y a pas de pièce à lire |
| **Un dossier arrêté** | arrêté depuis son passage |
| **Votre réglage « les dossiers arrêtés seulement »** | le dossier en cours n'y figure jamais |

## Ce qui la protège, et vous

| | Pourquoi |
|---|---|
| **Son passage ne se note que sur SON accès à CE client** | l'expert-comptable du même client, ou un autre de ses clients, n'est jamais touché (éprouvé en base) |
| **Elle n'écrit rien d'autre** | la base ne lui ouvre que ces deux instants ; ni vous ni elle ne pouvez réécrire une adresse ou un nom |
| **Votre journal ne change pas** | un passage n'est pas un téléchargement : il ne s'y écrit pas |

## Ce qui a été décidé sans vous, et pourquoi

| Décision | Ce qu'elle évite |
|---|---|
| **Deux heures pour une séance** | une heure couperait une révision longue en deux, et « Nouveau » s'effacerait au milieu ; le lendemain ouvre toujours une séance neuve |
| **Sous un client sans nouveauté, la ligne d'avant**, au lieu de « Rien de nouveau depuis votre passage » | perdre une ligne utile (combien de dossiers, jusqu'à quand) pour dire « rien » |
| **La ligne d'un dossier arrêté mène à sa carte** | le vrai écran n'a pas d'écran par mois, comme la planche ; la carte porte déjà ses fichiers |
| **« 1 ligne corrigée depuis votre rejet » n'y est pas** | la comptable ne rejette encore rien dans Cause : la ligne ne pourrait jamais paraître |

## Comment c'est éprouvé

| Suite | Ce qu'elle tient |
|---|---|
| `test-passage-du-comptable.ts` | jamais venue, rien ; la séance suivante voit tout depuis la fin de la précédente ; revenir pendant la séance n'efface rien ; le seuil des deux heures à la milliseconde ; **sa liste et la page disent le même compte**, sur mille séquences au hasard (**rouge** sur une règle de séance fausse : 3 cas tombent) ; l'ordre et les phrases ; chaque ligne mène où elle se lit, dans le bon exercice. 8 sur 8 |
| `test-acces-comptables-db.ts` | sous le rôle de l'application : rien la première fois ; deux jours après, « En cours, 2 pièces ajoutées, 2 lignes sans pièce » et le dossier de novembre ; la liste dit 2 sans rien écrire ; la même séance garde tout ; la suivante, plus rien ; le passage noté sur son accès seul, ni l'expert du même client, ni l'autre client ; rien sans session, rien après le retrait (**rouge** sans le droit d'écrire le passage). 29 sur 29 |
| `test-acces-comptable-e2e.ts` | dans un vrai navigateur : sa liste annonce N nouveautés, la page du client en montre N ; recharger ne les efface pas ; la ligne du dossier de janvier 2019 mène à sa carte, dans l'exercice 2019. 14 sur 14 avec le reste du parcours de la comptable |

**L'écran, regardé** à la largeur d'un téléphone : « 1 nouveauté depuis votre passage. » sous Atelier Démo dans sa liste ; sur la page du client, « Nouveau depuis votre passage » au-dessus d'« En cours », avec le dossier d'octobre arrêté le jour même ; l'appui mène à sa carte.

**La batterie entière** : pas encore jouée. Votre consigne du 15 décembre (*« ne jouez qu'une seule batterie pour vous 3 »*) : ce lot attend la même batterie que le .zip.

## Ce qui reste, et qui le tranche

| | Qui |
|---|---|
| **Un règlement retiré après l'arrêt du dossier qui l'a rangé** : une écriture d'annulation au dossier suivant (ma recommandation), ou un refus. Toujours en attente de votre choix (`docs/lot-dossier-arrete-fige.md`) | **vous** |
| Le dossier de clôture dans « À traiter » : Cause ne prépare pas encore de dossier de clôture | Cause, quand la clôture existera |
| « Ligne corrigée depuis votre rejet » : il faut d'abord qu'elle puisse rejeter une ligne | **vous**, si vous le voulez |
