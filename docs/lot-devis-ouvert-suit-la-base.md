# Le devis ouvert suit ce qui s'écrit ailleurs : le client, l'adresse, tes coordonnées

17 décembre 2026. Le reste du point 3 : ce qui restait ouvert après la batterie des quatre points.

## Le verdict

| | Verdict | Ce que la correction a supprimé | Fichier |
|---|---|---|---|
| Le téléphone du client corrigé par l'assistant, devis ouvert | **Corrigé à la racine.** La case montre le nouveau numéro, et ta case touchée le garde | le suivi des lignes écrit à la main dans l'écran | `src/components/atlas/useSuitLeServeur.ts` |
| Tes coordonnées changées sur un autre appareil | **Corrigé, par la même pièce** | la copie à l'écran du dernier IBAN accepté : c'est le serveur qui le dit | `src/app/chantiers/[id]/devis-complet/DevisCompletClient.tsx` |
| L'adresse du chantier changée sur un autre appareil | **Corrigé, par la même pièce** | la règle des lignes, fondue dans une règle unique pour tout l'écran | `src/lib/recaler-sur-la-base.ts` |
| La batterie | **Verte, sans un rouge** : 725 sur 725 suites base, 253 sur 253 navigateur, connexion derrière un proxy | | voir « La batterie » |

## Ce qui se passait, et c'était pire qu'un écran en retard

Le devis gardait le nom du client, son adresse, son e-mail, son téléphone, l'adresse du chantier et tes coordonnées dans une mémoire à lui, remplie une seule fois à l'ouverture. Ce qui changeait ailleurs pendant qu'il était ouvert ne s'affichait qu'au rechargement.

**Et c'était une perte.** Chaque case renvoie ce qu'elle montre quand tu la quittes. Tu touches la case du téléphone, tu passes à autre chose : l'ancien numéro repart en base et efface celui que l'assistant venait d'écrire. Vu sur l'ancien code, en base : le téléphone du client redevenu vide, celui de l'entreprise revenu à l'ancien.

## La correction

Une seule pièce suit le serveur pour tout l'écran : `useSuitLeServeur`. Une seule règle décide, `recalerSurLaBase`, la même que pour les lignes depuis hier :

- ce qui a changé au serveur entre à l'écran ;
- ce que ton doigt écrit reste, même si le serveur répond au même moment ;
- ta propre écriture, revenue du serveur, ne bouge rien.

Les lignes, le client, l'adresse du chantier et tes coordonnées passent tous par elle. Rien n'est écrit deux fois.

## Ce qui a été écarté

| | Pourquoi |
|---|---|
| recopier ce que le serveur rend dans chaque case | ce que tu tapes disparaîtrait sous tes yeux : un rendu neuf arrive après chaque case quittée |
| recharger la page après l'assistant | un pansement : la case touchée aurait toujours réécrit l'ancienne valeur |

## Les tests

| Suite | Ce qu'elle tient | Vue rouge |
|---|---|---|
| `test-devis-ouvert-suit-la-base-e2e.ts` (neuve) | le téléphone du client par l'assistant, celui de l'entreprise et l'adresse du chantier par un autre appareil, à l'écran et en base ; et ta frappe qui reste | oui, 3 cas sur 4 sur l'ancien code ; le 4ᵉ tient ce qui ne doit pas changer |
| `test-recaler-sur-la-base.ts` (8 cas de plus, 21 en tout) | la règle seule, sans écran | |

Avant la batterie, les 30 suites navigateur du devis et de ses voisins rejouées : 30 sur 30 vertes.

## La batterie

Jouée le 17 décembre 2026, une fois la batterie de la session 7 entièrement finie (ta consigne), sur `main` d'alors (`56be1e92b`) plus ce lot. Niveau 3 : le devis.

| Étape | Résultat |
|---|---|
| Types, lint, construction, mémoire du dépôt | verts |
| Suites base de données | 725 sur 725 |
| Suites navigateur | 253 sur 253 |
| Connexion derrière un proxy | verte |

Aucun rouge, et celui du logo des deux batteries d'avant (`test-placer-mon-logo-e2e`) est passé vert cette fois, sa photo couchée comprise : c'est le lot suivant, qui le rend bavard et corrige un autre défaut vu en le regardant.

## Ce qui reste ouvert

| | Qui |
|---|---|
| une case de l'entreprise quittée avec un espace à la fin reste comme tu l'as tapée, et ne suit plus un changement fait ailleurs avant le rechargement (la base retire l'espace) ; rien ne s'y perd | rien à faire tant que ça ne gêne pas |
| les autres écrans qui gardent une mémoire remplie à l'ouverture (le planning, par exemple) : la pièce est prête, chacun avec un test rouge d'abord | moi, si un cas se montre |
