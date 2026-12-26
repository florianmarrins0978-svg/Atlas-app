# TVA collectée : une ligne par facture, et la facture qui s'ouvre surlignée (26 décembre 2026)

La planche A qu'il a choisie (`appli/soignee/tva-collectee-par-facture.html`),
codée. Le document de la planche : `docs/lot-planche-tva-collectee-par-facture.md`.

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| une facture payée en trois fois tient UNE ligne | **fait** | `regrouperParPiece` (`src/lib/tva-par-taux.ts`) range les lignes du relevé par pièce ; `releveTvaCollecteeParTaux` rend des pièces (`src/server/repositories/factures.ts`) ; vu à l'écran : Roux F2026-000003, « 3 règlements, du 21/12 au 23/12 », une ligne |
| ses taux sont ceux que la facture imprime | **fait, au centime** | la pièce se répartit une seule fois entre ses taux : 480 € et 80 € à 20 %, 594 € et 30,97 € à 5,5 %, les chiffres du papier (`test-tva-par-taux.ts`, `test-tva-par-taux-db.ts`, vu à l'écran) |
| le total ne change pas | **vrai** | le relevé de Ma TVA est lu tel quel, seules ses lignes se regroupent : 2 053,00 € et 253,30 €, avant comme après ; `test-tva-par-taux-db.ts` le vérifie contre `releveTvaCollectee` |
| toucher la facture l'ouvre, ses lignes de TVA surlignées | **fait** | la place se lit dans le PDF servi par pdf.js (`src/lib/surligner-le-papier.ts`), posée sur la feuille par la visionneuse (`src/app/documents/pdf/VisionneusePdf.tsx`) ; soldée : « TVA 20 % », « TVA 5,5 % », « Total TTC » ; vu à l'écran |
| payée en partie : seule la TVA se surligne, une note dit l'encaissé | **fait** | `surlignageDeLaPiece` ; la note « Encaissé en décembre : 529,35 € sur 1 074,00 € » au-dessus de la facture ; vu à l'écran |
| la flèche ramène à la page | **vrai** | `test-tva-collectee-par-facture-e2e.ts`, troisième cas |
| un avoir ou un acompte sur devis | **pièces à part, qui ne s'ouvrent pas sur la facture** | `ttcDeLaFacture` nul pour eux ; un avoir garde son taux (poids pris en positif) |
| l'acompte de 100 € réparti sur deux taux (sa question) | **le prorata reste** | répondu dans le fil : chaque opération à son taux, ventilation « économiquement réaliste » (BOFiP TVA-DECLA-30-10-20) ; un seul taux serait arbitraire. La règle n'a pas bougé (`partsDesReglements`, `src/lib/exigibilite-tva.ts`) ; la ligne par facture règle ce qui le perdait : une facture payée dans le mois montre ses taux exacts |

## Ce que la correction a supprimé

- La ligne par règlement de la page « TVA collectée » (une pièce par ligne du
  relevé, `collectee/page.tsx`) et sa clé `${factureId}|${date}|${ttc}|${i}`.
- Le `<tr>` par taux de `TableauCalculette`, avec le `paddingTop: 0` qui collait
  la seconde part sous la première : les taux d'une pièce s'empilent dans une
  grille aux colonnes du tableau, `LARGEURS` tenant les deux.
- Trois libellés du papier écrits en dur : « TVA x % » et « Total TTC » dans
  `document-commun.ts`, « Total à payer » deux fois dans `facture-pdf.ts` et
  une fois dans `devis-pdf.ts`. Une seule écriture désormais
  (`src/lib/lignes-du-papier.ts`), que le papier imprime et que le surligné
  cherche : sans elle, un libellé changé éteignait le surligné sans bruit.

## Ce qui a été fait autrement, et pourquoi

- **La note dit « Encaissé », la planche disait « Reçu ».** Le même mot que la
  colonne de la page (« Encaissé », « Facturé » aux débits) : la facture dit ce
  que la page disait, et aux débits « reçu » serait faux.
- **Le total se cherche sous ses deux noms**, « Total TTC » et « Total à
  payer » : une facture archivée a pu être émise sous un autre régime que
  celui du jour (le papier lit le régime de l'entreprise au moment où il se
  compose, `factures.ts:2335`). Un seul des deux est sur la feuille.
- **Deux essais écartés pour empiler les taux**, vus à l'écran : la case du nom
  étendue sur les rangées des taux (`rowSpan`) écartait les taux pour suivre la
  hauteur du nom ; une rangée de remplissage n'y changeait rien. La grille
  garde l'écart de 6 px de la planche.
- **Deux défauts de ma première règle, trouvés en relisant, corrigés avant
  tout essai** : additionner les catégories de chaque ligne pesait un petit
  règlement comme la facture entière (chaque ligne apporte désormais sa part de
  chaque taux, sans arrondi) ; un avoir seul, en négatif, perdait son taux. Un
  cas pur pour chacun, vu rouge sans sa correction.

## La demande

Sa capture de la page « TVA collectée » de décembre, puis :

> Là, à cet endroit-là, c'est hyper brouillon. On sait pas trop comment ça se passe. Parce qu'en fait, là, il y a des TVA qui sont liés à des acomptes. Je pense qu'on peut faire plus simple. Et qu'il faut faire plus simple. Donc, va vérifier. Je veux pas de rustine, pas de doublon et tout corriger à la racine. Et tu me fais des tests en base pour être sûr que ça fonctionne bien et que ça ne casse rien ailleurs.

> Et lorsque je clique sur, par exemple, Ludovic, facture, nanana, ce qui serait bien, c'est que ça ouvre du coup la facture avec la ligne surlignée de ce qui correspond à l'encaissé et à la TVA.

> Ok pour la À

> Par contre, j'ai l'impression qu'avant, quand par exemple un acompte était payé ou un acompte de 100 € par exemple, et qu'il y avait plusieurs TVA, et l'application pouvait prendre 70 € d'une TVA à 20 et 30 € d'une TVA à 10. Mais je trouve qu'en faisant comme ça, on se perd. Il faudrait que ça fasse 100 € de la même TVA par exemple. Je sais pas ce que t'en penses. Va vérifier et dis-moi ce que t'en penses.

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot | `git diff --name-only origin/main...HEAD` | 23 |
| fichiers de code du lot (hors `docs/` et `.md`) | `git diff --name-only origin/main...HEAD -- src scripts` | 18 |
| écrans atteints | `npm run niveau` | 88 |
| appelants de `releveTvaCollecteeParTaux` | `grep -rlw releveTvaCollecteeParTaux src scripts` | 4 |
| écrans qui montent `TableauCalculette` | `grep -rlw TableauCalculette src/app` (hors lui-même) | 3 |
| appelants de `visionneuseDeLaFacture` | `grep -rlw visionneuseDeLaFacture src scripts` | 6 |
| appelants de `adresseDeLaVisionneuse` | `grep -rlw adresseDeLaVisionneuse src scripts` | 22 |
| suites navigateur qui lisent le tableau | `grep -rln "calculette\|tva/collectee\|tva/deductible\|tva-sur-le-ticket\|raison-calculette\|montant-collectee-ouvrir\|montant-deductible-ouvrir" scripts/*-e2e.ts scripts/test-acces-roles.ts` | 5 |
| suites navigateur qui ouvrent la visionneuse | `grep -rln "page-pdf\|documents/pdf" scripts/*-e2e.ts` | 9 |
| « Total à payer » encore écrit en dur | `grep -rn '"Total à payer"' src --include=*.ts --include=*.tsx` | 9 |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| le relevé rangé par pièce (`regrouperParPiece`, `releveTvaCollecteeParTaux` rend des pièces) | la liste « Vos factures » de Ma TVA va encore par règlement : `grep -n 'preuve-collectee' src/app/termines/tva/page.tsx` : 1. Laissée telle quelle, question posée (« Ce qui reste ouvert ») | `grep -rlw releveTvaCollecteeParTaux src scripts` : 4 (la page, sa fonction, deux suites en base) | `test-tva-par-taux.ts` 19 cas, `test-tva-par-taux-db.ts` 7 sur 7 sous `atlas_app`, `test-tva-d-un-acompte-db.ts` 0 échec |
| `TableauCalculette` : une rangée par pièce, ses taux dans une grille | `grep -rlw TableauCalculette src/app` : 3, la page collectée et la déductible, toutes deux vues | la page collectée, la déductible (`deductible/page.tsx:70`, une part par achat), les corrections (`piece-de-la-correction.ts`) | `test-tva-calculette-e2e`, `test-corriger-chez-la-comptable-e2e`, `test-tva-au-paiement-e2e`, `test-tva-collectee-par-facture-e2e` ; `test-acces-roles.ts` ; les deux pages regardées (`npm run voir`) |
| les libellés du papier écrits une fois (`libelleDeLaTva`, `LIBELLE_TOTAL_TTC`, `LIBELLE_TOTAL_A_PAYER`) | « Total à payer » / « Total TTC » encore en dur sur 7 écrans (`grep -rn '"Total à payer"' src` : 9 lignes) et « TVA x % » sur l'écran de la facture (`FactureClient.tsx:1188`) : des écrans, que rien ne cherche, hors de la demande ; le doublon `tauxLisible`/`tauxCourt` est déjà inventorié (`docs/doublons-et-rustines.md:126`) | `grep -rlw "libelleDeLaTva\|LIBELLE_TOTAL_TTC\|LIBELLE_TOTAL_A_PAYER" src` : `document-commun.ts`, `facture-pdf.ts`, `devis-pdf.ts`, `tva-par-taux.ts` ; tout PDF de devis, facture, avoir, contrat | `test-facture-pdf.ts`, `test-devis-pdf.ts`, `test-devis-pdf-mentions-legales.ts`, `test-devis-pdf-decennale-mediateur.ts`, `test-tous-les-pdf.ts`, `test-surligner-le-papier.ts` 5 sur 5, rouge vu quand le papier n'imprime plus le libellé partagé |
| la visionneuse surligne (`surligner`, `note` dans l'adresse) | aucun autre écran ne surligne un PDF : `grep -rn "ligne-surlignee" src` : 1 | `adresseDeLaVisionneuse` : 22 appelants, l'option est facultative et ne change rien sans elle ; `VisionneusePdf` : la visionneuse et l'aperçu du dossier | `test-visionneuse-pdf-e2e`, `test-zoom-du-document-e2e`, `test-devis-apercu-retour-e2e`, `test-devis-dictee-videe-e2e`, `test-devis-retour-apres-apercu-e2e`, `test-facture-retour-apres-pdf-e2e`, `test-fournisseurs-devis-e2e`, `test-dossiers-comptables-e2e`, `test-visionneuse-pdf.ts`, `test-toujours-un-retour.ts` |
| `periodeDansLaPhrase` (« en décembre », « au 4ᵉ trimestre ») | `grep -rn "en \${MOIS_LONGS\|au \${rangDuTrimestre" src` : 1, elle seule | la page collectée | le trimestre : pas vérifié à l'écran (la démo est mensuelle) ; sa règle est celle de `libelleCourt`, juste au-dessous |

## La revue indépendante

À remplir après le skill `revue-des-oublis`.

## Les contrôles, avec leurs chiffres

- `npx tsc --noEmit` : 0 erreur.
- Suites pures et gardes : 20 sur 20 (`test-pas-de-doublon`, `test-pas-de-pansement`, `test-couches`, `test-chartes-lisibles`, `test-pas-de-code-mort`, `test-aucune-fleche`, `test-nom-cause`, `test-chiffre-dans-la-case`, `test-toujours-un-retour`, `test-visionneuse-pdf`, `test-facture-pdf`, `test-tous-les-pdf`, `test-bandes-d-une-capture`, `test-tva-par-taux`, `test-surligner-le-papier`, `test-une-seule-recherche`, trois suites du PDF du devis, `garde-tirets`), plus `test-acces-roles`.
- En base, sous `atlas_app` : `test-tva-par-taux-db.ts` 7 sur 7, `test-tva-d-un-acompte-db.ts` 0 échec.
- Navigateur : 12 suites sur 12 au premier passage ; les 4 du tableau rejouées après le passage à la grille.
- Écran regardé : la page collectée sur le cas de sa capture, la déductible, la facture soldée et payée en partie.
- `npm run niveau` : niveau 3 (la TVA), qui exige `npm run verifier:avant-livraison`, sur son « oui ».

## La mesure

- trouvé par la revue : 0
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert

| Point | Qui le tranche |
|---|---|
| la liste « Vos factures » de Ma TVA, encore par règlement : par facture, ou retirée | lui |
| l'acompte réparti sur les taux : le prorata reste, sauf si sa comptable dit qu'un acompte paie une partie précise des travaux (il faudrait alors un réglage par devis) | lui, avec sa comptable |
| la batterie `npm run verifier:avant-livraison`, puis `main` | son « oui » |
| « Total à payer » et « TVA x % » écrits en dur sur 7 écrans : hors de la demande, rien ne les cherche | lui, s'il veut un lot |
