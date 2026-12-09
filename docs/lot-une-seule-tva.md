# Une seule TVA à 10 % garde ce qu'il y ajoute : verdict du lot

7 décembre 2026. Ta remarque : la main d'œuvre ne se mettait pas juste en dessous de ta ligne de TVA à 10 %.

## En bref

| | |
|---|---|
| **Le défaut** | reproduit : sur un devis sans ligne à 20 %, avec une seule TVA à 10 %, « Main d'œuvre » et « Ajouter une ligne » ouvraient une TVA à 20 % en dessous. Les totaux écrivaient aussi « TVA (20 %) » au-dessus d'un montant calculé à 10 % |
| **La correction** | à la racine : l'écran supposait qu'une TVA seule est toujours celle du devis. Une seule question le décide maintenant, pour le titre, les boutons, les totaux et l'appui long |
| **Ce que j'attends de toi** | rien |
| **Batterie** | jouée, verte pour ce lot. **Sur `main`** |

## Point par point

| | Verdict | Le fichier |
|---|---|---|
| « Main d'œuvre » sous la TVA à 10 % | fait | `DevisCompletClient.tsx` |
| « Ajouter une ligne » sous la TVA à 10 % | fait | `DevisCompletClient.tsx` |
| Totaux : « TVA (10 %) » | fait | `DevisCompletClient.tsx` |
| La TVA seule à 10 % porte son titre | fait : un titre qui dit son taux, comme quand il y en a deux | `src/lib/reduction-devis.ts` (`tauxANommer`) |

## Ce que j'ai refusé, et pourquoi

Corriger seulement les deux boutons. Le titre et les totaux seraient restés faux, et l'écran aurait eu deux réponses à la même question. Le papier n'a jamais eu le défaut : il écrit le taux de chaque ligne.

## Les tests

| | |
|---|---|
| `test-tva-seule-garde-ses-lignes-e2e.ts` | entre par tes deux boutons ; rouge sur l'ancien code (4 cas sur 4), vert sur le nouveau |
| `test-taux-a-nommer.ts` | la règle seule : vert |

## La batterie (7 décembre 2026, une seule pour les trois lots du jour)

| Étape | Résultat |
|---|---|
| Types, lint, construction, mémoire du dépôt | verts |
| Suites base de données | 664 sur 665 |
| Suites navigateur | 233 sur 233 |
| Connexion derrière un proxy | verte |

**Le seul rouge ne vient pas de ce lot** : `test-une-seule-recherche.ts` refuse quatre planches d'une autre session, déjà sur `main` (`ajouter-au-jour.html` et les trois `duree-*.html`, qui dessinent leur propre barre de recherche). Rejoué sur `main` seul, il y est rouge de la même façon. Le garde-fou de `main` a ouvert la fusion.

**Sur `main` le 7 décembre 2026** (commit `a6249fd7f`), avec les deux autres lots du jour.
