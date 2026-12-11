# Lier en un forfait, sur la facture : ce qui a été codé

11 décembre 2026. Sa demande : *« on a fait une planche pour ajouter un bouton
forfait pour le devis. Et il faudrait aussi qu'il soit pour les factures »*.
Sa planche `soignee/facture-lier-en-forfait.html`, et sa réponse : *« Oui ça
me vas »*.

## Où en est le lot

| | |
|---|---|
| codé | oui, sur la branche `claude/forfait-sur-la-facture` |
| éprouvé ici | trois suites vertes, écran regardé sur téléphone et sur ordinateur |
| batterie | 700/700 suites base, 242/243 suites navigateur ; le rouge (`test-main-oeuvre-sur-une-ligne-e2e.ts`) est sans rapport, et vert deux fois rejoué seul |
| sur `main` | oui, poussé après la batterie |

## Ce que fait l'écran, point par point de la planche

| La planche | L'écran | Fichier |
|---|---|---|
| « Forfait », pastille dorée à côté de « Main d'œuvre » | fait, dans chaque TVA | `TravauxSupplementairesClient.tsx` |
| un rond par travail en plus, toucher coche | fait ; pendant le choix, toucher une ligne la coche et n'ouvre aucun champ | `ChoixDuForfait.tsx` |
| « Lier N lignes en un forfait », « Annuler » | fait, au bas de l'écran, au-dessus des onglets | `ChoixDuForfait.tsx` |
| une ligne, 1 forfait, au prix de la somme, chaque tâche sur sa ligne | fait, au centime : la règle du devis, la même fonction | `src/lib/lier-en-forfait.ts` |
| « Délier » sous la description | fait ; les lignes reviennent telles qu'elles étaient, à leur place | `factures.ts` |
| la facture faite sans devis | fait : toutes ses lignes se lient | `factures.ts` |

## Ce qui est refusé

| Le cas | Pourquoi |
|---|---|
| une ligne du devis d'origine | le client l'a acceptée : elle ne se fond dans rien, même si l'écran l'envoyait |
| deux TVA différentes | un forfait n'a qu'un taux |
| une facture déjà partie | elle ne se retouche plus |

## Ce qui a été fait autrement que la planche, et pourquoi

| | |
|---|---|
| le rond | sur ordinateur, au bout de la ligne, il cachait le montant. Il se pose au bout de la description, comme sur le devis |
| l'ordre des lignes | le devis renumérote tout ; la facture ne touche pas au rang des lignes du devis, pour qu'une reprise du devis ne mélange pas l'ordre du papier |
| le rond et la barre | une seule pièce pour le devis et la facture : un réglage futur ne vaudra plus que pour l'un des deux |

## Ce qui a été dit et qui était faux

Le cas « un prix tapé juste avant de lier entre dans le forfait » devait
prouver que le forfait attend l'écriture du prix. **Il ne le prouve pas** : il
est resté vert quand la file d'attente était retirée, le serveur d'ici
répondant trop vite pour que le défaut se produise. Il prouve le résultat, pas
la protection. La protection est en place (`aLaSuite`), comme sur le devis.

## Ce qui reste ouvert

Rien qui attende une décision. Le numéro de migration a été pris sur `main`
pendant le travail : la mienne est la 0229.
