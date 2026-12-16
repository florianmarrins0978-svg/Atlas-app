# Doublons et rustines : l'inventaire (16 décembre 2026)

Sa demande : *« qu'il aille me chercher partout dans l'application où il y a des
doublons, des rustines, et qu'on corrige ça […] et qu'une fois qu'il les a
corrigés, qu'il fasse des tests pour voir si ça n'a pas cassé quelque chose
d'autre ailleurs. »*

Ce document porte **tout** ce qui a été trouvé, une ligne par cas. Il se met à
jour à chaque vague : une ligne corrigée se barre, avec sa date et ce que la
correction a supprimé.

## Le compteur

Ce que `scripts/test-pas-de-doublon.ts` mesure, et qui ne peut que baisser
(`scripts/_doublons.mjs`) :

| | 16 décembre, avant | après la vague 1 |
|---|---|---|
| noms de fonction exportés par plusieurs fichiers de `src/` | 56 noms, 127 fichiers | 55 noms, 124 fichiers |
| fonctions locales qui portent le nom d'une fonction exportée ailleurs | 55 noms, 104 copies | 54 noms, 103 copies |

Ce que le compteur ne voit pas (une même règle sous deux noms, un calcul recopié
en ligne, un `?? 0` qui cache un manque) est relevé à la main plus bas.

## Déjà corrigé

| Cas | Fichiers | Ce que la correction a supprimé | Quand |
|---|---|---|---|
| ~~deux règles pour lire un prix~~ | `src/lib/import-tarifs.ts` (`montantLu`), `src/lib/prix-achat.ts` | `lirePrixHt` et `nombreLu` : le prix tapé prenait 0,00 € et refusait « 8 € » | lot fournisseurs, 16 décembre |
| ~~un plafond de pages par défaut que les appelants contredisaient~~ | `src/server/pdf/attestation-deposee.ts` (`refusDuPdfDepose`) | la valeur d'office (4 pages) : chaque dépôt dit le sien, le devis de 5 pages passe | lot fournisseurs, 16 décembre |
| ~~le montant d'une ligne écrit quatre fois~~ | `src/lib/montant-de-ligne.ts` garde la règle | trois copies : `ChampsDuDevis.tsx` (l'écran du devis complet), la fonction locale de `devis-complet/actions.ts` (la dictée), `reprise-des-prix.ts` | vague 1, 16 décembre |

### Le montant d'une ligne : l'écart mesuré

Les quatre versions, mêmes entrées (`/tmp` de la session, script de mesure non
gardé ; les cas qui divergeaient sont désormais dans `test-reprise-des-prix.ts`
et `test-montant-de-ligne.ts`) :

| quantité × prix | la règle (décimal) | la reprise | l'écran du devis complet | la dictée (enregistrée) |
|---|---|---|---|---|
| 12,50 × 17,33 | 216,63 | 216,63 | **216,62** | **216,62** |
| 0,57 × 35,50 | 20,24 | **20,23** | 20,24 | 20,24 |
| 0,01 × 35,50 | 0,36 | 0,36 | **0,35** | **0,35** |
| « 2,5 » × 100 | 250,00 | **0,00** | 250,00 | **0,00** |
| 12,5 × −17,33 (une remise) | −216,63 | **−216,62** | **−216,62** | **−216,62** |

Sur 660 231 paires à deux décimales (la précision de la base) : l'écran et la
dictée se trompaient d'un centime **8 231 fois**, la reprise **379 fois**.

**Ce qui change à l'écran, et ce qui ne change pas.** Le PDF et les totaux du
devis lisent le montant ENREGISTRÉ de chaque ligne ; la correction n'en réécrit
aucun. Une ligne tapée était enregistrée juste et affichée fausse : l'écran dit
désormais ce que dit le PDF. Une ligne ajoutée à la dictée sur un demi-centime
était enregistrée un centime en dessous : elle le reste, et l'écran du devis
complet montre désormais un centime de plus que son PDF. Les recalculer touche
des documents existants : sa décision (`TODO.md`).
