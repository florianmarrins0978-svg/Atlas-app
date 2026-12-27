# Planche : les acomptes à part (27 décembre 2026)

## La demande

> Je pense que les accompte ne doivent pas apparaître dans le calcule de tva et que seulement une fois la facture entièrement payer la on la rentre dans le calcule de tva ça évitera les problème et les incompréhensions comme on as la, et du coup les accompte doivent rentrer dans une catégorie apart dans le document comptable
> Va vérifier mais je pense qu'on peux faire comme ça

Puis, après ma réponse (le calcul ne peut pas changer, l'affichage oui) :

> Oui fait la planche pour ça

Puis, devant la variante A, avec sa capture :

> ce que je comprends pas, c'est que là, il y a marqué 3 règlements. Pourquoi il n'y en a que 2? Pourquoi, s'il y a marqué 3 règlements, en haut, tu laisses le montant total et tu listes les 3 règlements qu'il y a eu? Donc, s'il y a eu un règlement à 500 €, bah, tu mets 500 €. Si on a eu un à 100, tu mets 100. Si on a eu un à 44, tu mets 44. Et à côté, tu mets, du coup, le pourcentage de TVA. Je comprends pas pourquoi tu veux pas faire ça.

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| sortir les acomptes du calcul de la TVA, attendre la facture soldée | **non : la loi l'interdit** | « c'est l'encaissement de chacun des acomptes qui donne ouverture à l'exigibilité de la TVA », les entrepreneurs de travaux nommés (BOFiP [BOI-TVA-BASE-20-20](https://bofip.impots.gouv.fr/bofip/283-PGP.html/identifiant=BOI-TVA-BASE-20-20-20181107) § 70) ; les sommes taxables sont « avances, acomptes, règlements pour solde » (même page, § 30) ; article 269, 2, c du code des impôts. `docs/QUESTIONS.md` § 20 le disait : la TVA est due « quand vous êtes payé ». Attendre le solde, c'est déclarer en retard : redressement et intérêts. Confiance : 95 % |
| une catégorie à part pour les acomptes dans le dossier comptable | **elle existe** | la rubrique « Acomptes reçus », compte 4191 (`src/lib/categories-comptables.ts:108`), dans le PDF (`src/server/pdf/dossier-comptable-pdf.ts:642`, `:1100`), l'Excel (`src/lib/excel-du-dossier.ts:96`, `:236`) et le fichier d'import de la comptable (`src/lib/fec-import.ts:181`) |
| « 3 règlements » mais deux lignes | **ses deux lignes sont les deux taux de la facture** | une rangée par taux dans la ligne de la facture (`src/app/termines/tva/TableauCalculette.tsx`, la grille sous « UNE LIGNE PAR PIÈCE ») ; le compte des règlements, c'est `p.lignes.length` (`src/app/termines/tva/collectee/page.tsx:95`). Reproduit ici : F2026-000003 réglée en 3 fois (529,35 €, 500,00 €, 44,65 €), deux rangées, 480,00 € à 20 % et 594,00 € à 5,5 % |
| ce qu'il appelle « acompte » | **deux choses pour lui, une seule pour l'appli** | l'appli n'écrit « Acompte » que pour l'argent reçu sur le devis, avant la facture (`collectee/page.tsx:93`) ; un paiement en plusieurs fois après la facture est un règlement de la facture, au compte client (411) chez la comptable. La planche garde ce sens, celui du dossier comptable |
| le total, puis les 3 règlements, chacun avec son taux | **faisable, avec une limite : sur une facture à deux taux, un règlement paie les deux** | le relevé compte déjà la TVA de chaque règlement (`releveTvaCollectee`, une ligne par paiement : 529,35 € donne 54,69 €, 500,00 € donne 51,66 €, 44,65 € donne 4,62 €, soit 110,97 €, la TVA de la facture au centime) ; mais chacun est réparti entre 20 % et 5,5 % au prorata (`partsDesReglements`, `src/lib/exigibilite-tva.ts`), son « taux » de la ligne vaut 11,52 % (`tauxTva`), qui n'est pas un taux légal. Ses deux taux s'écrivent donc à côté de chaque règlement ; sur une facture à un seul taux, le taux est unique. C'est la variante C |
| une demande d'apparence se dessine d'abord | **planche faite** | `CLAUDE.md` § 3 bis ; `appli/soignee/tva-acomptes-a-part.html`, en tête de `appli/essais.html` |
| rien dans `src/` | **vrai** | `git diff --stat origin/main -- src` : vide |

## Ce que la planche montre

Posée sur la vraie page « TVA collectée » de décembre, figée sur la base de
démonstration (`appli/scripts/tva-acomptes-a-part/`) : le cas de sa capture
(trois factures réglées en sept fois, `../tva-collectee-par-facture/poser-le-cas.mjs`,
rejoué tel quel) et un acompte de 540 € reçu le 10 décembre sur un devis parti.
Les noms et les montants sont inventés ; les règlements écrits dans B et C, et
leur TVA, sont lus par le relevé de l'appli (`lire-les-reglements.mjs`,
`reglements.json`).

| Choix | État | Ce qu'on voit |
|---|---|---|
| Les acomptes | Aujourd'hui | l'acompte « Garnier, Acompte 2026-000005 » mêlé aux factures |
| | **À part** | un intertitre « Factures » sur les factures, et sous elles « Acomptes reçus » avec l'acompte ; « Acompte » monte dans l'intertitre, la ligne garde « Devis 2026-000005 » |
| Une facture à deux taux (acomptes à part dans les trois) | Aujourd'hui | « 3 règlements », deux rangées |
| | **A** | la ligne de la facture porte son total encaissé (1 074,00 €, TVA 110,97 €), puis « dont à 20 % » et « dont à 5,5 % » en dessous, plus discrets |
| | **B** | ses règlements écrits sous le numéro (« 529,35 € le 21/12 », « 500,00 € le 23/12 », « 44,65 € le 23/12 »), ses rangées par taux comme aujourd'hui |
| | **C**, sa version | la ligne porte le total (1 074,00 €, TVA 110,97 €), puis une rangée par règlement : son jour, son montant, ses taux (« 20 % et 5,5 % » sur une facture à deux taux, « 20 % » sur une facture à un taux), sa TVA lue dans le relevé. La planche refuse de se composer si la TVA des règlements ne retombe pas sur celle de la facture |

Le total (2 593,00 €, TVA 343,30 €) et « Par taux » ne bougent pas d'un centime
dans les six états.

## Ce que je recommande : à part, et C

- **À part** : c'est sa demande, et le mot « Acomptes reçus » est celui du
  dossier comptable ; sa comptable retrouve la même rubrique.
- **C** (révisé après sa question du 27 décembre ; je recommandais A) : il
  pense en règlements, et C les montre tels qu'il les a reçus, chacun avec sa
  TVA, qu'il retrouve sur sa banque ; le total en tête en est la somme. La
  limite : sur une facture à deux taux, la TVA d'un règlement mêle ses deux
  taux, et ne se refait pas de tête ; la part de chaque taux, celle de la
  déclaration, reste dans « Par taux ». A dit cette part facture par facture ;
  B met deux séries de chiffres côte à côte. Confiance : 70 %.

## Ce que le code devra trancher (le lot suivant, sur son choix)

- **Le classement est une règle** : un acompte est une pièce dont le motif est
  « acompte » (`regrouperParPiece`, `src/lib/tva-par-taux.ts:148`) ; le bloc se
  tire de ce motif, jamais du libellé.
- **Une seule pièce pour les deux pages** (`TableauCalculette`) : la TVA
  déductible n'a pas d'acompte ; ses intertitres ne doivent pas y apparaître.
- **A** : le total de la ligne se tire des parts déjà calculées, sans seconde
  addition (`p.parts`) ; une facture à un seul taux garde sa ligne d'aujourd'hui.
- **C** : la TVA de chaque règlement est celle de sa ligne du relevé
  (`totalTva`), et leur somme doit retomber sur la TVA de la pièce, qui est
  répartie UNE fois (`regrouperParPiece`). Ici elles retombent au centime ; la
  règle devra le garantir (un reste d'arrondi va à un règlement, jamais au
  total), et une suite base le prouver. Le « taux » d'une ligne de relevé
  (11,52 %) ne s'affiche jamais : on écrit les taux de la facture.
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
- Parcours à 390 px (`scripts/planche-figee/parcourir.mjs`) : 6 états, largeur 390,
  gestes sans mot ni réponse : 0, erreurs : aucune ; chaque état photographié en
  entier.
- `npm run verifier:memoire`, `scripts/test-todo-sans-titre-menteur.ts`, le garde
  des tirets sur les lignes ajoutées : voir la livraison.

## Ce qui reste ouvert, et qui le tranche

| Point | Qui |
|---|---|
| les acomptes : aujourd'hui ou à part | lui |
| une facture à deux taux : aujourd'hui, A, B ou C | lui |
| la part d'un acompte à chaque taux (prorata ou un seul taux) | sa comptable, question 15 de `appli/soignee/questions-au-comptable.html` |
| ajouter au § 20 de `docs/QUESTIONS.md` la réponse sur les acomptes et la TVA | lui (`AGENTS.md` : je propose, il dit oui) |
