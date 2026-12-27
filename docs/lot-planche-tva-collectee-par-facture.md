# Planche : TVA collectée, une ligne par facture (26 décembre 2026)

## La demande

Sa capture de la page « TVA collectée » de décembre, puis :

> Là, à cet endroit-là, c'est hyper brouillon. On sait pas trop comment ça se passe. Parce qu'en fait, là, il y a des TVA qui sont liés à des acomptes. Je pense qu'on peut faire plus simple. Et qu'il faut faire plus simple. Donc, va vérifier. Je veux pas de rustine, pas de doublon et tout corriger à la racine. Et tu me fais des tests en base pour être sûr que ça fonctionne bien et que ça ne casse rien ailleurs.

Puis, pendant le travail :

> Et lorsque je clique sur, par exemple, Ludovic, facture, nanana, ce qui serait bien, c'est que ça ouvre du coup la facture avec la ligne surlignée de ce qui correspond à l'encaissé et à la TVA.

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| les chiffres de sa capture sont faux | **non, ils sont justes** | refaits à la main : chaque part retombe sur son règlement (22,31 + 27,69 = 50,00 ; 3,72 = 22,31 ÷ 6 ; 1,44 = 27,69 × 5,5 ÷ 105,5), et sa facture F2026-000003 à 20 % et 10 % retombe sur 504 € à 20 % et 275 € à 10 %, 109 € de TVA. Reproduit ici sur le même cas (`appli/scripts/tva-collectee-par-facture/poser-le-cas.mjs`) : total de la page 253,30 €, celui de Ma TVA |
| une facture revient autant de fois qu'elle a de règlements | **vrai** | le relevé fait une ligne par règlement (`src/server/repositories/factures.ts:3197`, `entreesDuReleve`) et la page en fait une pièce chacune (`src/app/termines/tva/collectee/page.tsx:83`) |
| chaque règlement se coupe en une rangée par taux, la seconde loin de la première | **vrai** | un `<tr>` par part (`src/app/termines/tva/TableauCalculette.tsx:119`) : la seconde tombe sous le bloc du nom et se lit comme une ligne orpheline |
| des montants qu'aucune pièce ne porte | **vrai** | 19,96 € et 24,69 € : un règlement de 44,65 € réparti au prorata de la facture (`ventilerParTaux`, `src/lib/tva-par-taux.ts:105`). Il ne peut les vérifier contre rien |
| « des TVA liées à des acomptes » | **ce sont des règlements partiels** | aucune ligne « Acompte » sur sa capture : l'appli n'écrit ce mot que pour un acompte reçu avant la facture, sur son devis (`collectee/page.tsx:90`). Ses lignes sont les règlements d'une facture payée en plusieurs fois |
| la facture s'ouvre avec ses lignes surlignées | **faisable sans rien recalculer** | une facture émise est un fichier archivé (`src/app/api/factures/[id]/pdf/route.ts:48`) ; pdf.js y lit « TVA 20 % », « TVA 5,5 % » et « Total TTC » avec leur place (`figer.mjs`, `bandes.json`), et la visionneuse a déjà un calque par page où l'appli pose des zones (`src/app/documents/pdf/VisionneusePdf.tsx:295`) |
| une demande d'apparence se dessine d'abord | **planche faite** | `CLAUDE.md` §3 bis ; `appli/soignee/tva-collectee-par-facture.html`, en tête de `appli/essais.html` |
| rien dans `src/` | **vrai** | `git diff --stat origin/main -- src` : vide |

## Ce que la planche montre

Posée sur la vraie page de décembre et la vraie facture, figées sur la base de
démonstration (`appli/scripts/tva-collectee-par-facture/`). Les noms et les
montants sont inventés ; la forme est celle de sa capture (3 factures, dont 2 à
deux taux, 7 règlements).

| État | Ce qu'on voit |
|---|---|
| Le tableau, aujourd'hui | 12 lignes pour 3 factures |
| **A** | une ligne par facture : ses règlements du mois additionnés, « 3 règlements, du 21/12 au 23/12 » sous le numéro, ses taux l'un sous l'autre à côté du nom. 3 lignes |
| **B** | une ligne par facture, un seul montant et une seule TVA ; une facture mixte nomme ses taux (« 20 % et 5,5 % »), leur détail est dans « Par taux ». 3 lignes |
| Toucher la facture, payée dans le mois | la facture s'ouvre, « TVA 20 % », « TVA 5,5 % » et « Total TTC » surlignés de l'or de la colonne TVA |
| Toucher la facture, payée en partie | le Total TTC n'est pas l'encaissé : il ne se surligne pas, et une ligne dit « Reçu en décembre : 529,35 € sur 1 074,00 € » (montant d'exemple) |

Le total et « Par taux » ne bougent pas d'un centime dans A et B.

## Ce que je recommande : A

- A garde ce qu'il a demandé le 25 septembre (*« il faudrait savoir c'est une
  TVA à combien »*) : chaque rangée se vérifie seule, encaissé ÷ 6 à 20 %.
- Payée dans le mois, la ligne de A porte les chiffres mêmes de la facture
  (480,00 € à 20 %, 80,00 € de TVA) : ceux que le surlignage montre. La page et
  la facture se vérifient l'une par l'autre.
- B est plus court, mais la TVA d'une facture mixte n'y est qu'une somme, à
  refaire par taux sur la facture. Confiance moyenne : s'il ne vérifie jamais
  taux par taux, B.

## Ce que le code devra trancher (le lot suivant, sur son choix)

- **Le regroupement est une règle, pas un affichage** : une fonction pure de
  `src/lib/tva-par-taux.ts` regroupe les lignes du relevé par pièce (une
  facture, un avoir, un acompte sur son devis restent des pièces distinctes),
  additionne, puis répartit la somme UNE fois entre les taux de la pièce
  (`ventilerParTaux`). Une facture payée dans le mois retombe alors exactement
  sur ses taux imprimés, sans le centime d'écart qu'additionner des parts déjà
  arrondies peut laisser. Le relevé lui-même reste par règlement : la date de
  chaque règlement fait la période (Ma TVA, le dossier du comptable).
- **Une rangée par pièce dans `TableauCalculette`**, ses parts empilées dans
  les cases : la page de la TVA déductible en profite, c'est la même pièce.
- **Le surlignage** : l'adresse de la visionneuse porte ce qu'il faut
  surligner ; la place se lit dans le PDF servi (pdf.js, texte de la page),
  dans le calque déjà posé sur chaque page. Les libellés cherchés viennent de
  la constante qui les imprime, pas d'une seconde écriture.
- **Les suites** : la règle sans base (`test-tva-par-taux.ts`), la base sous
  `atlas_app` (`test-tva-par-taux-db.ts` : une facture payée en trois fois fait
  une ligne, le total reste celui de Ma TVA, une facture soldée retombe sur ses
  taux), et les suites navigateur de la page (`test-tva-calculette-e2e.ts`,
  `test-tva-au-paiement-e2e.ts`, `test-corriger-chez-la-comptable-e2e.ts`).

## Ce qui reste ouvert, et qui le tranche

- **Lui** : A ou B ; et le surlignage, tel que dessiné ou autrement.
- **Lui** : Ma TVA garde plus bas sa propre liste, par règlement
  (`src/app/termines/tva/page.tsx:382`, « Vos factures », 7 règlements). C'est
  la même TVA collectée, montrée deux fois. Le lot de code la passera par
  facture comme la page, sauf s'il préfère la retirer.

## Les contrôles

- La planche parcourue par `scripts/planche-figee/parcourir.mjs`, chaque geste
  touché : A, la facture, sa flèche, B, « Payée en partie », l'assistant,
  « Aujourd'hui », sa facture, « Copier » ; gestes sans réponse : 0 ; erreurs : aucune.
- Aucune suite de l'appli jouée : rien dans `src/`.
