# Une photo debout sur le papier (16 décembre 2026)

**Sa réponse :** *« Ensuite code »*, aux points restés ouverts du lot du fond
(`docs/lot-fond-sur-quelles-pages.md`).

`ARCHITECTURE.md` §708. Aucune migration. Aucun fichier rangé n'est réécrit.

---

## Ce qui est livré

| Point ouvert | Verdict | Où |
|---|---|---|
| Les logos déjà rangés couchés (27 octobre au 16 décembre) | **fait** : ils sortent debout dès que le code est servi, sans script et sans rien réécrire chez personne | `image-du-pdf.ts` |
| La photo de l'attestation d'assurance | fait | `document-commun.ts`, `joindreLAttestation` |
| Les tickets du dossier du comptable | fait | `dossier-comptable-pdf.ts` |
| Les photos et le croquis des fiches de sécurité | fait | `fiche-securite-pdf.ts` |
| Le logo des services à la personne | fait | `attestation-fiscale-pdf.ts` |
| Une facture importée en photo | fait : la page prend le sens de la photo | `lire-piece.ts`, `photoEnPdf` |
| Le plan d'arrosage | passe par le même chemin ; ses 249 photos n'ont aucune étiquette qui tourne, il sort identique | `plan-arrosage-pdf.ts` |

## Ce qui a été fait autrement, et pourquoi

**La correction de ce matin est retirée, et ce que j'en disais était faux.**
J'avais corrigé à l'entrée (l'écran repeignait la photo, le serveur refusait
une photo couchée) en écrivant que corriger dans chaque PDF laisserait le
suivant refaire le défaut. C'était vrai d'un geste recopié huit fois, faux d'un
passage unique qu'un contrôle impose. Et la correction d'entrée laissait les
logos déjà rangés de côté, ce qui demandait de réécrire leurs fichiers.

| | |
|---|---|
| un seul passage pour poser une image dans un PDF | il lit l'étiquette de la photo et la pose debout, angle compris. Rien d'autre ne peut poser une image : le contrôle refuse un autre chemin |
| la photo se range telle qu'elle arrive | l'écran la montre déjà debout (le navigateur lit l'étiquette) ; le papier la lit maintenant pareil |
| la place du logo n'a pas bougé | elle ne garde que la largeur ; la hauteur se déduit de la photo, lue désormais dans le bon sens |

## Ce qui a été refusé

| | Ce qu'il aurait coûté |
|---|---|
| un script qui redresse les fichiers rangés | réécrire des fichiers chez chaque artisan, pour un défaut que la lecture corrige seule |
| redresser à chaque porte d'entrée | sept portes, et la huitième referait le défaut |
| ajouter un outil d'image au serveur | un programme de plus à installer sur chaque espace, pour un calcul de rotation |

## Les preuves

| Contrôle | Ce qu'il tient | Vu rouge |
|---|---|---|
| `test-photos-debout-pdf.ts` (neuf) | les huit sens d'une photo, contre la table de la norme écrite à part : le logo d'une facture, le fond tourné de 20°, l'attestation d'assurance, une facture importée, la règle sous quatre angles. Il refuse un autre chemin que le passage unique | oui : la taille, le logo et la page importée, avant la correction ; le garde-fou, sur un texte inventé |
| `test-fond-sur-quelles-pages-pdf.ts` | une photo couchée se lit debout et son fond garde son rapport | adapté |
| `test-placer-mon-logo-e2e.ts` | la photo se range avec son étiquette, l'écran la pose debout | adapté, **pas encore joué** : il demande la batterie |
| 24 suites pures des PDF et des garde-fous | devis, facture, attestation fiscale, dossier du comptable, fiches de sécurité, plan d'arrosage, import, couches, code mort, pansement, tirets | toutes vertes |
| un devis rendu et regardé | logo et attestation d'une photo couchée, debout tous les deux | |

**Batterie : pas encore jouée.** Le lot touche le devis et la facture : niveau 3.

## Ce qui reste ouvert

| | Qui tranche |
|---|---|
| La batterie complète | lui, son « oui » |
| Une photo PNG avec une étiquette d'orientation | rare, et pdf-lib ne la lit pas : posée telle qu'elle est rangée. Rien à faire tant qu'aucune n'est vue |
| Le calcul du niveau de risque tient les scripts des planches pour inertes | à coder, lot d'outillage à part |
