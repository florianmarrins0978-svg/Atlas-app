# Lier des lignes du devis en un forfait : ce qui a été codé

9 décembre 2026. Sa planche `soignee/devis-lier-en-forfait.html`, et sa
consigne : *« ta planche me va, ne me fais pas d'erreur en la codant, vérifie
qu'elle fonctionne, et corrige à la racine »*.

## Où en est le lot

| | |
|---|---|
| codé | oui, sur la branche `claude/sharp-cerf-32axrw` |
| éprouvé ici | trois suites vertes, écran regardé sur téléphone et sur ordinateur, PDF du client relu |
| sur `main` | **non** : niveau 3 (argent, schéma), la batterie entière attend son « oui » |

## Ce que fait l'écran, point par point de la planche

| La planche | L'écran | Fichier |
|---|---|---|
| « Forfait », pastille dorée à côté de « Main d'œuvre » | fait, dans chaque TVA | `DevisCompletClient.tsx` |
| un rond à la place de la croix, toucher coche | fait ; pendant le choix, toucher une ligne la coche et n'ouvre aucun champ | `DevisCompletClient.tsx` |
| « Lier N lignes en un forfait », éteint sous deux | fait ; sous deux lignes, le bouton dit « Touchez les lignes à lier » | `DevisCompletClient.tsx` |
| « Annuler » | fait ; rien ne s'écrit | `DevisCompletClient.tsx` |
| une ligne à la place de la première choisie, chaque tâche sur sa ligne, 1 forfait, prix de la somme | fait, au centime | `src/lib/lier-en-forfait.ts` |
| « Délier » sous la description | fait ; les lignes reviennent telles qu'elles étaient, à la place du forfait | `lignes-prix.ts` |
| plusieurs forfaits, les totaux ne bougent jamais | fait ; un forfait peut aussi entrer dans un forfait, et chaque « Délier » défait un geste | `test-lier-en-forfait-db.ts` |

## Ce qui est refusé, en une phrase à l'écran

| Le cas | Pourquoi |
|---|---|
| une ligne « à chiffrer » | son prix n'existe pas : le forfait en inventerait un |
| deux TVA différentes | un forfait n'a qu'un taux ; fondre 10 % dans 20 % changerait ce que paie le client |
| un devis déjà parti | il ne se retouche plus, comme le reste de l'écran |

## Ta question : les anciennes lignes reviennent-elles ?

**Elles revenaient, et c'est corrigé.** Le défaut était plus ancien que le
forfait : un devis sans aucune ligne, en face d'une dictée, se refabriquait
tout seul en rouvrant la page. Tout lier en un forfait puis le supprimer
(ou retirer chaque ligne à la croix) ramenait toute la dictée.

Désormais, une dictée qui a déjà fait ton devis ne le refait plus, même s'il
est vide : c'est ton choix. Une dictée **nouvelle** refait bien le devis.

Joué dans le navigateur, sur téléphone, en vérifiant la base à chaque étape :

| Geste | Lignes du devis |
|---|---|
| départ | 6 |
| lier 3 lignes | le forfait + 3 |
| recharger, puis Aperçu | le forfait + 3, rien ne revient |
| Délier, puis Aperçu | les 6 d'origine, à leur place |
| tout lier, supprimer le forfait | 0 |
| recharger, puis Aperçu | **0, la dictée ne revient pas** |

## Vérifié, avec les chiffres

| Contrôle | Résultat |
|---|---|
| `test-lier-en-forfait.ts` (la règle, sans base) | 18 cas verts |
| `test-lier-en-forfait-db.ts` (en base, sous le rôle de l'appli, RLS comprise) | 11 cas verts ; **vu rougir** sur deux sabotages (prestations non déplacées, devis parti non refusé) |
| `test-lier-en-forfait-e2e.ts` (par son geste, téléphone 390 × 664) | 9 cas verts ; le dernier (tout retirer, Aperçu, recharger) **vu rougir** sur l'ancienne règle |
| `test-devis-a-preparer.ts`, `test-note-vocale-repo.ts` | verts ; le cas neuf de chacune **vu rougir** d'abord |
| `test-migration-0226-base-habitee.ts` (la migration sur une base qui a vécu, sous RLS) | 4 cas verts ; **vu rougir** sans la levée de la RLS |
| suites voisines de la dictée (`test-ia-01-actions`, `test-ia-04-devis-prep`, `test-proposition-prix`, `test-ia-01-repo`, `test-note-vocale-envoi-db`) | vertes |
| PDF du client, relu | les trois tâches sur trois lignes, « 1 forfait », total HT, « dont main d'œuvre » et TVA identiques à avant |
| types, lint, tirets, flèches, couches, code mort, pansements, chartes | verts |
| **batterie entière** | **pas jouée** : elle attend ton « oui » |

## Fait autrement que la planche, et pourquoi

1. **La barre du bas prend la place de « Choisir la date ».** Posée à part,
   elle passait sous la barre d'onglets de ton téléphone, et sur ordinateur
   le bouton vert dépassait de chaque côté. Vu à la capture, pas au test.
2. **Le rond est à la place exacte de la croix.** Au bout de la ligne, sur
   ordinateur, il couvrait le montant.
3. **« dont 640 € de main d'œuvre » reste sous le forfait.** La planche
   l'effaçait ; la part est juste (la somme de celles des lignes), et c'est ce
   qui explique le prix.

## Ce que j'ai corrigé dans mon propre travail

- J'avais ajouté un refus pour qu'un forfait n'apprenne aucun prix. **Retiré
  avant livraison** : un forfait est une ligne à plusieurs travaux, et la règle
  qui décide déjà de ce cas (`prixAttribuable`) suffit. Deux règles pour la
  même question finissent par diverger.
- En liant, l'ordre des prestations sous le forfait tenait du hasard de la
  base (trouvé par la suite en base, qui a rougi en la rejouant). Corrigé :
  elles suivent l'ordre des lignes.
- Le test du bouton « Main d'œuvre » écrit plus tôt aujourd'hui faisait rougir
  les types : corrigé (une ligne), dans son propre lot.

## Ce qui reste ouvert

| | Qui |
|---|---|
| jouer la batterie entière, puis mettre sur `main` | toi : ton « oui » |
| un forfait repris par « Dernier devis » sur un autre chantier arrive sans « Délier » | à décider si ça compte pour toi ; rien ne se perd, c'est une ligne au bon prix |
| pendant qu'une ligne est liée, l'appli ne s'en sert plus pour te rappeler son prix ; elle revient au « Délier » | rien à faire, c'est dit |
