# Planche : les acomptes à part (27 décembre 2026)

## La demande

> Je pense que les accompte ne doivent pas apparaître dans le calcule de tva et que seulement une fois la facture entièrement payer la on la rentre dans le calcule de tva ça évitera les problème et les incompréhensions comme on as la, et du coup les accompte doivent rentrer dans une catégorie apart dans le document comptable
> Va vérifier mais je pense qu'on peux faire comme ça

Puis, après ma réponse (le calcul ne peut pas changer, l'affichage oui) :

> Oui fait la planche pour ça

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| sortir les acomptes du calcul de la TVA, attendre la facture soldée | **non : la loi l'interdit** | « c'est l'encaissement de chacun des acomptes qui donne ouverture à l'exigibilité de la TVA », les entrepreneurs de travaux nommés (BOFiP [BOI-TVA-BASE-20-20](https://bofip.impots.gouv.fr/bofip/283-PGP.html/identifiant=BOI-TVA-BASE-20-20-20181107) § 70) ; les sommes taxables sont « avances, acomptes, règlements pour solde » (même page, § 30) ; article 269, 2, c du code des impôts. `docs/QUESTIONS.md` § 20 le disait : la TVA est due « quand vous êtes payé ». Attendre le solde, c'est déclarer en retard : redressement et intérêts. Confiance : 95 % |
| une catégorie à part pour les acomptes dans le dossier comptable | **elle existe** | la rubrique « Acomptes reçus », compte 4191 (`src/lib/categories-comptables.ts:108`), dans le PDF (`src/server/pdf/dossier-comptable-pdf.ts:642`, `:1100`), l'Excel (`src/lib/excel-du-dossier.ts:96`, `:236`) et le fichier d'import de la comptable (`src/lib/fec-import.ts:181`) |
| « 3 règlements » mais deux lignes | **ses deux lignes sont les deux taux de la facture** | une rangée par taux dans la ligne de la facture (`src/app/termines/tva/TableauCalculette.tsx`, la grille sous « UNE LIGNE PAR PIÈCE ») ; le compte des règlements, c'est `p.lignes.length` (`src/app/termines/tva/collectee/page.tsx:95`). Reproduit ici : F2026-000003 réglée en 3 fois (529,35 €, 500,00 €, 44,65 €), deux rangées, 480,00 € à 20 % et 594,00 € à 5,5 % |
| ce qu'il appelle « acompte » | **deux choses pour lui, une seule pour l'appli** | l'appli n'écrit « Acompte » que pour l'argent reçu sur le devis, avant la facture (`collectee/page.tsx:93`) ; un paiement en plusieurs fois après la facture est un règlement de la facture, au compte client (411) chez la comptable. La planche garde ce sens, celui du dossier comptable |
| une demande d'apparence se dessine d'abord | **planche faite** | `CLAUDE.md` § 3 bis ; `appli/soignee/tva-acomptes-a-part.html`, en tête de `appli/essais.html` |
| rien dans `src/` | **vrai** | `git diff --stat origin/main -- src` : vide |

## Ce que la planche montre

Posée sur la vraie page « TVA collectée » de décembre, figée sur la base de
démonstration (`appli/scripts/tva-acomptes-a-part/`) : le cas de sa capture
(trois factures réglées en sept fois, `../tva-collectee-par-facture/poser-le-cas.mjs`,
rejoué tel quel) et un acompte de 540 € reçu le 10 décembre sur un devis parti.
Les noms et les montants sont inventés ; les règlements écrits dans B sont lus
dans la base (`figer.mjs`, `reglements.json`).

| Choix | État | Ce qu'on voit |
|---|---|---|
| Les acomptes | Aujourd'hui | l'acompte « Garnier, Acompte 2026-000005 » mêlé aux factures |
| | **À part** | un intertitre « Factures » sur les factures, et sous elles « Acomptes reçus » avec l'acompte ; « Acompte » monte dans l'intertitre, la ligne garde « Devis 2026-000005 » |
| Une facture à deux taux (acomptes à part dans les trois) | Aujourd'hui | « 3 règlements », deux rangées |
| | **A** | la ligne de la facture porte son total encaissé (1 074,00 €, TVA 110,97 €), puis « dont à 20 % » et « dont à 5,5 % » en dessous, plus discrets |
| | **B** | ses règlements écrits sous le numéro (« 529,35 € le 21/12 », « 500,00 € le 23/12 », « 44,65 € le 23/12 »), ses rangées par taux comme aujourd'hui |

Le total (2 593,00 €, TVA 343,30 €) et « Par taux » ne bougent pas d'un centime
dans les cinq états.

## Ce que je recommande : à part, et A

- **À part** : c'est sa demande, et le mot « Acomptes reçus » est celui du
  dossier comptable ; sa comptable retrouve la même rubrique.
- **A** : le total de la ligne est la somme de ses règlements
  (529,35 + 500,00 + 44,65 = 1 074,00), qu'il peut vérifier ; « dont à 20 % »
  dit en toutes lettres ce que sont les rangées. Dans B, les montants des
  règlements (529,35 €) et ceux des taux (480,00 €) ne se ressemblent pas : deux
  séries de chiffres à côté l'une de l'autre. Confiance moyenne : s'il veut
  retrouver chaque virement sur sa banque, B.

## Ce que le code devra trancher (le lot suivant, sur son choix)

- **Le classement est une règle** : un acompte est une pièce dont le motif est
  « acompte » (`regrouperParPiece`, `src/lib/tva-par-taux.ts:148`) ; le bloc se
  tire de ce motif, jamais du libellé.
- **Une seule pièce pour les deux pages** (`TableauCalculette`) : la TVA
  déductible n'a pas d'acompte ; ses intertitres ne doivent pas y apparaître.
- **A** : le total de la ligne se tire des parts déjà calculées, sans seconde
  addition (`p.parts`) ; une facture à un seul taux garde sa ligne d'aujourd'hui.
- **Ma TVA, « Vos factures »** passe aussi par facture : le même classement s'y
  pose, ou la planche le dit avant.
- Les suites qui lisent les rangées (`scripts/test-tva-collectee-par-facture-e2e.ts`,
  `[data-atlas="ligne-calculette"]`) suivront la règle, pas le libellé
  (`CLAUDE.md` § 5 bis).

## Ce que la correction a supprimé

Rien : c'est une planche, aucun code ne change. Le calcul que sa demande voulait
modifier reste, parce que la loi le veut ainsi.

## Les contrôles

- `npm run niveau` : niveau 1 (planche, documents).
- Parcours à 390 px (`scripts/planche-figee/parcourir.mjs`) : 5 états, largeur 390,
  gestes sans mot ni réponse : 0, erreurs : aucune ; chaque état photographié en
  entier.
- `npm run verifier:memoire`, `scripts/test-todo-sans-titre-menteur.ts`, le garde
  des tirets sur les lignes ajoutées : voir la livraison.

## Ce qui reste ouvert, et qui le tranche

| Point | Qui |
|---|---|
| les acomptes : aujourd'hui ou à part | lui |
| une facture à deux taux : aujourd'hui, A ou B | lui |
| la part d'un acompte à chaque taux (prorata ou un seul taux) | sa comptable, question 15 de `appli/soignee/questions-au-comptable.html` |
| ajouter au § 20 de `docs/QUESTIONS.md` la réponse sur les acomptes et la TVA | lui (`AGENTS.md` : je propose, il dit oui) |
