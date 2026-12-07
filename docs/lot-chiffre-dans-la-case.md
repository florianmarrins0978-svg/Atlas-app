# Un chiffre ne se coupe plus dans sa case : verdict du lot

7 décembre 2026. Ta capture : « Acompte 30.0( % ». Et ta remarque : *« c'est des trucs qu'on avait déjà corrigés. Je comprends pas comment ces problèmes réapparaissent. »*

## En bref

| | |
|---|---|
| **L'acompte** | réparé : « 30 % », et la case grandit pour « 33,33 » |
| **Trois autres cases du même défaut** | réparées : la remise des travaux supplémentaires, la main d'œuvre ajoutée, le prix d'un tarif |
| **Pourquoi ça revenait** | la règle qui écrit « 30 » au lieu de « 30.00 » était recopiée écran par écran ; une case neuve l'oubliait. Elle vit maintenant dans la case elle-même |
| **Ce que j'attends de toi** | rien |
| **Batterie** | jouée, verte pour ce lot. **Sur `main`** |

## Point par point

| | Verdict | Le fichier |
|---|---|---|
| Acompte « 30.0( % » | fait : la case relit le chiffre et garde sa place, puis grandit au-delà | `src/components/atlas/ChampChiffre.tsx`, `LigneAcompte.tsx` |
| Remise des travaux supplémentaires | fait | `TravauxSupplementairesClient.tsx`, `Remise.tsx` |
| Quantité et prix de la main d'œuvre ajoutée | fait | `LigneMainDoeuvre.tsx`, `RepartirLaMainOeuvre.tsx` |
| Prix d'un tarif (« 45.00 ») | fait : la case devient un champ de texte, la virgule se lit au serveur | `ReglagesClient.tsx`, `src/server/repositories/tarifs.ts` |
| Montant d'un règlement, cases de TVA | passées par la même case | `ReglementsRecus.tsx`, `ChampsDuDevis.tsx` |

## Ce que j'ai décidé, et pourquoi

| | |
|---|---|
| **Une seule case pour tous les chiffres de la base** | c'est ce qui empêche le défaut de revenir : deux copies de la règle sont retirées |
| **Un garde-fou qui relève toutes les cases** | `test-chiffre-dans-la-case.ts` mesure chaque case chiffrée de largeur fixe contre le plus long chiffre qu'elle porte. Une case neuve oubliée rougit la batterie. Vu rouge sur le code d'avant |
| **Une règle écrite** | `CLAUDE.md` §3 et `ARCHITECTURE.md` §650 |

## Ce qui n'est pas touché

Les montants écrits avec leurs centimes (« 1250,00 ») se lisent bien et tiennent dans leur case : je les ai laissés.

## Les tests

| | |
|---|---|
| `test-chiffre-dans-la-case.ts` | vert ; vu rouge sur le code d'avant (B à E tombaient) |

## La batterie (7 décembre 2026, une seule pour les trois lots du jour)

| Étape | Résultat |
|---|---|
| Types, lint, construction, mémoire du dépôt | verts |
| Suites base de données | 664 sur 665 |
| Suites navigateur | 233 sur 233 |
| Connexion derrière un proxy | verte |

**Le seul rouge ne vient pas de ce lot** : `test-une-seule-recherche.ts` refuse quatre planches d'une autre session, déjà sur `main` (`ajouter-au-jour.html` et les trois `duree-*.html`, qui dessinent leur propre barre de recherche). Rejoué sur `main` seul, il y est rouge de la même façon. Le garde-fou de `main` a ouvert la fusion.

**Sur `main` le 7 décembre 2026** (commit `a6249fd7f`), avec les deux autres lots du jour.

## Ce qui reste ouvert

| | Qui tranche |
|---|---|
| Les écrans touchés (devis, facture, travaux en plus, Réglages, tarifs) n'ont pas été regardés ici : le serveur qui les ouvre m'a été refusé dans ce conteneur. Leurs parcours ont été joués dans un vrai navigateur, et la largeur de chaque case est mesurée par la suite. **À regarder sur ton espace**, l'acompte d'un devis d'abord | toi |
