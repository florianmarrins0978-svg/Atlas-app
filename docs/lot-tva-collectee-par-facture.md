# TVA collectée : une ligne par facture, et la facture qui s'ouvre surlignée (26 décembre 2026)

La planche A qu'il a choisie (`appli/soignee/tva-collectee-par-facture.html`),
codée. Le document de la planche : `docs/lot-planche-tva-collectee-par-facture.md`.

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| une facture payée en trois fois tient UNE ligne sur « TVA collectée » | **fait** | `regrouperParPiece` (`src/lib/tva-par-taux.ts`) range les lignes du relevé par pièce ; `piecesDuReleve` (`src/server/repositories/factures.ts`) en fait les pièces de la page ; vu à l'écran : Roux F2026-000003, « 3 règlements, du 21/12 au 23/12 », une ligne |
| la liste « Vos factures » de Ma TVA aussi | **fait** | la planche l'annonçait (« le lot de code la passera par facture comme la page, sauf s'il préfère la retirer ») ; mêmes pièces, même facture ouverte surlignée (`src/app/termines/tva/page.tsx`, `piece-du-releve.ts`) ; « Règlements encaissés » quand il y en a plusieurs |
| ses taux sont ceux que la facture imprime | **fait, au centime** | la pièce se répartit une seule fois entre ses taux : 480 € et 80 € à 20 %, 594 € et 30,97 € à 5,5 %, les chiffres du papier (`test-tva-par-taux.ts`, `test-tva-par-taux-db.ts`, vu à l'écran) |
| le total ne change pas | **vrai** | le relevé de Ma TVA est lu tel quel, une fois (`tvaDeLaPeriode`), seules ses lignes se regroupent : 2 053,00 € et 253,30 €, avant comme après ; `test-tva-par-taux-db.ts` le vérifie contre `releveTvaCollectee` |
| toucher la facture l'ouvre, ses lignes de TVA surlignées | **fait** | la place se lit dans le PDF servi par pdf.js (`bandesDeLaPage`, `src/lib/surligner-le-papier.ts`), posée sur la feuille par la visionneuse (`src/app/documents/pdf/VisionneusePdf.tsx`) ; soldée : « TVA 20 % », « TVA 5,5 % », « Total TTC » ; vu à l'écran |
| payée en partie : seule la TVA se surligne, une note dit l'encaissé | **fait** | `surlignageDeLaPiece` ; la note « Encaissé en décembre : 529,35 € sur 1 074,00 € » au-dessus de la facture ; vu à l'écran |
| sous chacune des 18 typographies proposées | **fait, après correction** | sous Cousine, pdf.js rend « TVA 20 % » en trois morceaux et rien ne se surlignait ; le libellé se lit désormais sur la rangée (`bandesDuPapier`) ; `test-surligner-le-papier.ts` compose la facture sous les 18 |
| un papier qui ne porte pas les libellés | **le dit à l'écran** | « Lignes à surligner introuvables sur ce papier. » (`rien-a-surligner`) au lieu d'une facture blanche sans un mot |
| la flèche ramène à la page | **vrai** | `test-tva-collectee-par-facture-e2e.ts`, troisième cas |
| un avoir ou un acompte sur devis | **pièces à part, qui ne s'ouvrent pas sur la facture** | `ttcDeLaFacture` nul pour eux ; un avoir garde son taux (poids pris en positif) |
| l'acompte de 100 € réparti sur deux taux (sa question) | **le prorata reste** | répondu dans le fil : chaque opération à son taux, ventilation « économiquement réaliste » (BOFiP TVA-DECLA-30-10-20) ; un seul taux serait arbitraire. La règle n'a pas bougé (`partsDesReglements`, `src/lib/exigibilite-tva.ts`) ; la ligne par facture règle ce qui le perdait : une facture payée dans le mois montre ses taux exacts |

## Ce que la correction a supprimé

- La ligne par règlement de « TVA collectée » ET de la liste de Ma TVA, avec
  leurs deux clés recomposées à l'écran (`${factureId}|${date}|${ttc}|${i}` et
  `${numero}|${date}|${ttc}|${i}`) : la pièce porte sa clé (`cle`) et ses jours
  (`premierJour`, `dernierJour`), écrits une fois dans la règle.
- Le `<tr>` par taux de `TableauCalculette`, avec le `paddingTop: 0` qui collait
  la seconde part sous la première : les taux d'une pièce s'empilent dans une
  grille aux colonnes du tableau, `LARGEURS` tenant les deux.
- La seconde lecture du relevé : `releveTvaCollecteeParTaux` relisait
  `releveTvaCollectee`, et la page collectée recomposait elle-même la TVA de la
  période (`tvaDesAchats` puis `tvaCollectee`). Les deux écrans passent par
  `tvaDeLaPeriode`, puis `piecesDuReleve` sur le relevé déjà lu.
- Trois libellés du papier écrits en dur : « TVA x % » et « Total TTC » dans
  `document-commun.ts`, « Total à payer » deux fois dans `facture-pdf.ts` et
  une fois dans `devis-pdf.ts`. Une seule écriture désormais
  (`src/lib/lignes-du-papier.ts`), que le papier imprime et que le surligné
  cherche. Le papier imprime les mêmes lettres qu'avant.
- La taille de la page lue à part dans la visionneuse (`taillePdf`) et dans la
  suite : une seule lecture, `bandesDeLaPage`.
- Le calcul du nom de la période écrit deux fois (`libelleCourt` et la phrase
  de la note) : `nomDeLaPeriode`.
- Le `console.warn` quand rien n'est trouvé : l'écran le dit.
- Le choix « le » ou « du … au … » écrit dans la page collectée seule :
  `joursDeLaPiece`, pour les deux écrans.
- Trois `?? []` repris du code d'avant dans `piecesDuReleve`, relevés quand il
  a demandé « pas de rustine ? » : une facture ou un avoir que le relevé
  annonce et que la lecture ne rend pas passait pour « non noté », quand la
  même absence levait une erreur pour le total. Une seule exigence désormais
  (`lue`), qui le dit ; reste `avoirsPar.get(...) ?? []`, la vraie réponse
  d'une facture sans avoir. Pas vu rouge : il faudrait une base où le relevé
  et ses factures se contredisent. Les deux cas d'avoir de
  `test-tva-par-taux-db.ts` (encaissements, débits) passent par elle.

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
- **Un défaut vu en regardant Ma TVA, corrigé** : deux règlements du même jour
  s'y lisaient « 2 règlements, du jeudi 17 décembre ». La page collectée
  écrivait déjà « le 17/12 » ; la règle vit désormais à un seul endroit pour
  les deux (`joursDeLaPiece`), et la suite navigateur la tient.
- **Ma TVA garde son compte de règlements** en tête de la liste (« 7
  règlements » au-dessus de 3 lignes) : il reste vrai, et la place ne change
  pas.
- **Les lignes partagées par les deux écrans** (le lien, le mot du montant)
  vivent dans `src/app/termines/tva/piece-du-releve.ts`, à côté de
  `piece-de-la-correction.ts` qui fait de même pour les corrections : la note
  emploie `periodeDansLaPhrase`, qui vit dans `src/server/`, et `src/lib/` ne
  peut pas y remonter (`CLAUDE.md` §4 sexies).

## La demande

Sa capture de la page « TVA collectée » de décembre, puis :

> Là, à cet endroit-là, c'est hyper brouillon. On sait pas trop comment ça se passe. Parce qu'en fait, là, il y a des TVA qui sont liés à des acomptes. Je pense qu'on peut faire plus simple. Et qu'il faut faire plus simple. Donc, va vérifier. Je veux pas de rustine, pas de doublon et tout corriger à la racine. Et tu me fais des tests en base pour être sûr que ça fonctionne bien et que ça ne casse rien ailleurs.

> Et lorsque je clique sur, par exemple, Ludovic, facture, nanana, ce qui serait bien, c'est que ça ouvre du coup la facture avec la ligne surlignée de ce qui correspond à l'encaissé et à la TVA.

> Ok pour la À

> Par contre, j'ai l'impression qu'avant, quand par exemple un acompte était payé ou un acompte de 100 € par exemple, et qu'il y avait plusieurs TVA, et l'application pouvait prendre 70 € d'une TVA à 20 et 30 € d'une TVA à 10. Mais je trouve qu'en faisant comme ça, on se perd. Il faudrait que ça fasse 100 € de la même TVA par exemple. Je sais pas ce que t'en penses. Va vérifier et dis-moi ce que t'en penses.

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot | `git diff --name-only origin/main` plus les nouveaux (`git status --short \| grep '^??'`) | 28 (avant la page du document) |
| fichiers de code du lot | la même, sous `src` et `scripts` | 21 |
| écrans atteints | `npm run niveau` | 88 |
| appelants de `piecesDuReleve` | `grep -rlw piecesDuReleve src scripts` (hors `factures.ts`) | 4 |
| appelants de `lienDeLaPiece` et `joursDeLaPiece` | `grep -rlw "lienDeLaPiece\|joursDeLaPiece" src scripts` (hors leur fichier) | 2 |
| appelants de `bandesDeLaPage` | `grep -rlw bandesDeLaPage src scripts` (hors son fichier) | 2 |
| fichiers qui emploient `TableauCalculette` | `grep -rlw TableauCalculette src/app` (hors lui-même) : deux pages et un type | 3 |
| appelants de `visionneuseDeLaFacture` | `grep -rlw visionneuseDeLaFacture src scripts` (hors son fichier) | 4 |
| appelants de `adresseDeLaVisionneuse` | `grep -rlw adresseDeLaVisionneuse src scripts` | 21 |
| typographies proposées | `TYPOGRAPHIES` (`src/lib/allure-documents.ts`), comptées par la suite | 18 |
| suites navigateur des écrans touchés | `ls scripts/*-e2e.ts \| xargs grep -ln "termines/tva\|page-pdf\|documents/pdf\|ligne-calculette\|preuve-collectee"`, plus `test-devis-facture-a-l-encre-e2e` (appelle `visionneuseDeLaFacture`) | 32 |
| « Total à payer » encore écrit en dur | `grep -rn '"Total à payer"' src --include=*.ts --include=*.tsx` | 9 lignes : 7 sur 6 écrans, `lignes-du-papier.ts`, `fiches-mode-emploi/devis.ts` |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| le relevé rangé par pièce (`regrouperParPiece`, `piecesDuReleve` sur le relevé de `tvaDeLaPeriode`) | la liste de Ma TVA allait aussi par règlement : passée par facture dans ce lot. `grep -rn "releve.lignes.map" src` : 0 | `piecesDuReleve` : les deux écrans et deux suites en base ; `tvaDeLaPeriode` : les deux écrans et la carte de Terminés (`tvaDeLaPeriodeCourante`, inchangée) | `test-tva-par-taux.ts` 19 cas, `test-tva-par-taux-db.ts` 7 sur 7 et `test-tva-d-un-acompte-db.ts` 0 échec sous `atlas_app`, par `tvaDeLaPeriode` comme les pages ; les suites navigateur de Ma TVA (ligne « suites navigateur ») |
| `TableauCalculette` : une rangée par pièce, ses taux dans une grille | `grep -rlw TableauCalculette src/app` : 3 fichiers, les deux pages qui le montent (toutes deux regardées) et `piece-de-la-correction.ts`, qui n'en prend que le type | la page collectée, la déductible (`deductible/page.tsx:70`, une part par achat), les corrections (`piece-de-la-correction.ts`) | `test-tva-calculette-e2e`, `test-corriger-chez-la-comptable-e2e`, `test-tva-au-paiement-e2e`, `test-tva-collectee-par-facture-e2e` ; les deux pages regardées (`npm run voir`) |
| les libellés du papier écrits une fois (`libelleDeLaTva`, `LIBELLE_TOTAL_TTC`, `LIBELLE_TOTAL_A_PAYER`) | « Total à payer » / « Total TTC » encore en dur sur 6 écrans et « TVA x % » sur l'écran de la facture (`FactureClient.tsx:1188`) : du texte d'écran, que rien ne cherche, hors de la demande ; le doublon `tauxLisible`/`tauxCourt` est déjà inventorié (`docs/doublons-et-rustines.md:126`) | `document-commun.ts`, `facture-pdf.ts`, `devis-pdf.ts`, `tva-par-taux.ts` ; tout PDF de devis, facture, avoir, contrat. Les chaînes sont les mêmes lettre pour lettre (`git diff origin/main -- src/server/pdf`) | `test-facture-pdf.ts`, `test-devis-pdf.ts`, `test-devis-pdf-mentions-legales.ts`, `test-devis-pdf-decennale-mediateur.ts`, `test-tous-les-pdf.ts`, `test-surligner-le-papier.ts` 6 sur 6, rouge vu quand le papier n'imprime plus le libellé partagé |
| la visionneuse surligne (`surligner`, `note` dans l'adresse ; `rien-a-surligner`) | aucun autre écran ne surligne un PDF : `grep -rn "ligne-surlignee" src` : 1 | `adresseDeLaVisionneuse` : 21 appelants ; `visionneuseDeLaFacture` : `FactureClient.tsx`, `EnAttenteDePaiement.tsx`, `piece-du-releve.ts`, une suite. L'option est facultative : sans elle, l'adresse est la même lettre pour lettre (`src/lib/visionneuse-pdf.ts`) ; `VisionneusePdf` : la visionneuse et l'aperçu du dossier | `test-visionneuse-pdf-e2e`, `test-zoom-du-document-e2e`, les suites du devis et de la facture qui ouvrent un PDF, `test-dossiers-comptables-e2e`, `test-devis-facture-a-l-encre-e2e`, `test-visionneuse-pdf.ts`, `test-toujours-un-retour.ts` ; l'aperçu du dossier regardé |
| un libellé lu sur la rangée, morceau après morceau (`bandesDuPapier`) | `grep -rln "getTextContent" src` : 2 fichiers ; l'autre lecture (`src/server/import/lire-piece.ts:76`) joint tout le texte pour l'IA et ne cherche aucun libellé : pas le même défaut | `grep -rlw bandesDuPapier src scripts` : son seul fichier, par `bandesDeLaPage` (la visionneuse et la suite du papier) | `test-surligner-le-papier.ts`, les 18 typographies, rouge sous Cousine avant la correction |
| `periodeDansLaPhrase` et `libelleCourt` sur un seul nom (`nomDeLaPeriode`) | `grep -rn "MOIS_LONGS\[" src/server/periode-tva.ts` : 1 | `grep -rlw "libelleCourt\|periodeDansLaPhrase" src` : `FrisePeriodes.tsx`, `CalendrierPeriodes.tsx`, `piece-du-releve.ts` (la note) | `test-periode-tva.ts` (cas neuf : « en décembre », « au 4ᵉ trimestre », « au 1ᵉʳ trimestre ») |

## La revue indépendante

Le skill `revue-des-oublis`, sur le commit du lot (`59047b9`), une fois la
demande, les inventaires et « ce que chaque modification peut casser
ailleurs » écrits. 13 trouvailles, chacune relue dans le code avant d'être
corrigée. Ce qu'elle a cherché porte la commande de son propre rapport.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| le même défaut ailleurs (`git grep -n 'releve.lignes.map'`) | la liste « Vos factures » de Ma TVA va encore par règlement, alors que la planche annonçait qu'elle passerait par facture | vrai, lu dans `src/app/termines/tva/page.tsx:382` (`releve.lignes.map((l, i) =>`) et `docs/lot-planche-tva-collectee-par-facture.md` (« Le lot de code la passera par facture comme la page, sauf s'il préfère la retirer ») : passée par facture, mêmes pièces, même facture surlignée ; `grep -rn "releve.lignes.map" src` rend 0 |
| la mémoire du dépôt (`git diff --name-only origin/main...HEAD \| grep -c CHANGELOG`) | pas d'entrée au `CHANGELOG.md` | vrai, la commande rendait 0 : l'entrée est dans `CHANGELOG.md`, sous `## 2026-12-26` |
| la mémoire du dépôt (`sed -n 15,20p TODO.md`) | `TODO.md` dit encore « à lui de choisir » | vrai, lu dans `TODO.md:15` (« PLANCHE PUBLIÉE ; À LUI DE CHOISIR ») : la tâche dit ce qui est fait, ce qui attend son « oui », et la question de l'acompte |
| la mémoire du dépôt (`sed -n 33440,33448p ARCHITECTURE.md`, `sed -n 1729,1737p HANDOVER.md`, `git grep -n surligner -- ARCHITECTURE.md HANDOVER.md`) | `ARCHITECTURE.md` §416 et `HANDOVER.md` décrivent l'ancienne règle ; la visionneuse n'y dit pas `surligner` | vrai, lu dans `ARCHITECTURE.md:33442` (« la ligne du relevé se RÉPARTIT »), `ARCHITECTURE.md:28719` (`adresseDeLaVisionneuse(fichier, titre)`) et `HANDOVER.md:1734` (`releveTvaCollecteeParTaux`) : §416 et la ligne de la visionneuse repris, §772 neuf, la table de `HANDOVER.md` reprise |
| la page du document (`ls docs \| grep tva-collectee`) | la page du document manque | vrai, la commande ne rendait que la planche : `node scripts/md-en-page.mjs docs/lot-tva-collectee-par-facture.md` |
| les renvois `fichier:ligne` vers les fichiers déplacés (`grep -n tauxLisible src/lib/tva-par-taux.ts`) | `docs/doublons-et-rustines.md` renvoie à `tva-par-taux.ts:154`, déplacé par le lot | vrai, la commande rendait 284 : renvoi corrigé dans `docs/doublons-et-rustines.md` et son inventaire A. Le voisin `periode-tva.ts:105` était déjà faux avant le lot (`git show 47ef521:src/server/periode-tva.ts \| grep -n "function libellePeriode"` rend 95) : repointé |
| un doublon, nom et calcul (`grep -n 'cle' src/lib/tva-par-taux.ts src/app/termines/tva/collectee/page.tsx`) | ce qu'est une pièce écrit deux fois (la clé de la règle et celle de l'écran) | vrai, lu dans `collectee/page.tsx:95` et `tva-par-taux.ts:138` : `regrouperParPiece` rend sa `cle`, et ses jours ; les deux écrans les prennent |
| un doublon, nom et calcul (`sed -n 101,117p src/server/periode-tva.ts`) | le nom de la période calculé deux fois | vrai, lu dans `periode-tva.ts:108` et `:112-116` : `nomDeLaPeriode`, que `libelleCourt` et `periodeDansLaPhrase` partagent |
| les écrans atteints (`npm run niveau`, comparé aux écrans regardés) | des écrans atteints non regardés, dont la visionneuse et l'aperçu du dossier | vrai en partie : la visionneuse, Ma TVA et l'aperçu du dossier regardés (`npm run voir`, et la visionneuse attendue jusqu'à ce que la page soit peinte). Les autres écrans atteints le sont par les générateurs de PDF, dont le papier ne change pas d'une lettre (`git diff origin/main -- src/server/pdf`), et par les suites navigateur : pas regardés un par un |
| les appelants (`grep -rlw visionneuseDeLaFacture src scripts`) | trois appelants de `visionneuseDeLaFacture` absents du document | vrai, la commande rendait `FactureClient.tsx`, `EnAttenteDePaiement.tsx`, une suite ; lu dans `src/lib/visionneuse-pdf.ts` que l'adresse sans `surligner` est la même : nommés dans « Ce que chaque modification peut casser ailleurs » |
| les inventaires rejoués (`git diff --name-only origin/main...HEAD \| wc -l`, `grep -rlw adresseDeLaVisionneuse src scripts \| wc -l`) | des nombres d'inventaire faux (fichiers, appelants, écrans) | vrai, rejoués à la fin du lot : 28 fichiers, 21 appelants, 9 lignes « Total à payer » sur 6 écrans et 2 fichiers de `src/lib/` |
| un pansement (`sed -n 320,330p src/app/documents/pdf/VisionneusePdf.tsx`) | rien de trouvé sur le papier ne se dit qu'à la console | vrai, lu dans `VisionneusePdf.tsx:327-328` (`console.warn`) : l'écran le dit (`rien-a-surligner`), le `console.warn` retiré ; cas neuf dans `test-tva-collectee-par-facture-e2e.ts` |
| un doublon (`git grep -n 'getViewport({ scale: 1' -- src scripts`) | la taille de la page lue trois fois, et la suite ne passait pas par la lecture de la visionneuse | vrai, lu dans `VisionneusePdf.tsx:185-188` (`taillePdf`) et `scripts/test-surligner-le-papier.ts:59-60` : `bandesDeLaPage` dans `src/lib/surligner-le-papier.ts`, que la visionneuse et la suite appellent ; `taillePdf` supprimé |
| ce qu'elle n'a pas pu vérifier | les autres typographies ; la note au trimestre ; une facture archivée sous un ancien libellé ; la bande sur la bonne rangée, à l'œil ; les chiffres des suites | joué : la facture composée sous les 18 `TYPOGRAPHIES` (`npx tsx scripts/test-surligner-le-papier.ts`) a montré **un défaut réel**, rien de surligné sous Cousine, corrigé dans `bandesDuPapier` (rouge avant, vert après) ; la note au trimestre tenue par `npx tsx scripts/test-periode-tva.ts` (pas vue à l'écran, la démonstration est au mois) ; la bande regardée à 390 px, soldée et en partie ; les suites rejouées (« Les contrôles »). Une facture archivée sous un ancien libellé : pas vérifiable ICI (les PDF archivés sont dans sa base) ; si cela arrive, l'écran le dit désormais |

## Les contrôles, avec leurs chiffres

- `npx tsc --noEmit` : 0 erreur.
- Suites pures et gardes : 23 sur 23 (`test-pas-de-doublon`, `test-pas-de-pansement`, `test-couches`, `test-chartes-lisibles`, `test-pas-de-code-mort`, `test-aucune-fleche`, `test-nom-cause`, `test-chiffre-dans-la-case`, `test-toujours-un-retour`, `test-visionneuse-pdf`, `test-facture-pdf`, `test-tous-les-pdf`, `test-bandes-d-une-capture`, `test-tva-par-taux`, `test-surligner-le-papier`, `test-une-seule-recherche`, trois suites du PDF du devis, `test-periode-tva`, `test-acces-roles`, `test-premier-du-mois`, `test-todo-sans-titre-menteur`). Retiré du compte : `garde-tirets`, lancé seul, n'a rien lu (c'est un déclencheur qui attend un outil d'écriture sur son entrée standard) ; la règle des tirets est tenue par `test-aucun-tiret.ts`, vert dans la batterie, et les 2 118 lignes ajoutées par les deux lots repassées dans `decider` (`scripts/garde-tirets.mjs`) : 0 refus.
- En base, sous `atlas_app` : `test-tva-par-taux-db.ts` 7 sur 7, `test-tva-d-un-acompte-db.ts` 0 échec.
- Après la correction des `?? []` : `tsc` 0 erreur ; `test-pas-de-pansement`, `test-pas-de-doublon`, `test-pas-de-code-mort`, `test-couches` verts ; en base `test-tva-par-taux-db.ts` 7 sur 7, `test-tva-d-un-acompte-db.ts` 0 échec ; navigateur, les 4 suites des deux écrans, 4 sur 4.
- Navigateur : les 31 suites des écrans touchés, 31 sur 31, plus `test-devis-facture-a-l-encre-e2e` 1 sur 1 ; après la dernière retouche (« le » ou « du »), les 4 suites des deux écrans rejouées, 4 sur 4, dont `test-tva-collectee-par-facture-e2e` 6 sur 6.
- Vus rouges sur l'état dégradé : le cas des typographies (Cousine, avant la correction de `bandesDuPapier`) ; le cas de Ma TVA, l'ancienne date remise un instant (« 3 règlements, du samedi 26 décembre » : rouge, la bonne ligne accusée), puis rétablie. Le cas « introuvables » n'a pas été rejoué sur l'ancien code : l'ancien écran n'avait pas le message.
- Écrans regardés : la page collectée sur le cas de sa capture, la déductible, Ma TVA (avant et après « le »), la facture soldée et payée en partie, l'aperçu du dossier (novembre, peint, sans surligné ni message).
- `npm run niveau` : niveau 3 (la TVA), qui exige `npm run verifier:avant-livraison`, sur son « oui ».
- La batterie commune avec le lot de la session 3 (`docs/lot-sauvegarde-sans-audio.md`), à sa demande (« fusionne avec la 3 et joue une seule batterie pour vous deux »), jouée sur `a1fc02c16` (les deux lots et `main` du 26 décembre) : Types, Lint, Atelier, Construction, Fournisseurs d'IA, Données de démonstration et Connexion derrière un proxy verts ; suites base 781 sur 781 ; suites navigateur 273 sur 273. Une étape rouge, « Mémoire du dépôt » : `TODO.md` renvoyait à `docs/lot-etiquette-du-fournisseur.md`, absent ; la ligne venait de `4c162a398` (la planche d'une autre session, sur `main`), aucun des deux lots ne la touche (`git log -S lot-etiquette-du-fournisseur -- TODO.md`), et `main` l'a corrigée depuis (`ce1ae243f`). Après refusion de `main` (des planches et des documents) : `npx tsx scripts/verifier-ce-qui-a-bouge.ts` au vert, `npm run verifier:memoire` vert (8 fichiers).

## La mesure

- trouvé par la revue : 14 (ses 13 trouvailles, et le défaut de Cousine, trouvé en vérifiant ce qu'elle n'avait pas pu vérifier) ; un de plus vu ensuite en regardant Ma TVA (« du » pour un seul jour), et les trois `?? []` relevés en relisant le diff à sa question, avant toute livraison
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert

| Point | Qui le tranche |
|---|---|
| l'acompte réparti sur les taux (question 15 du document pour sa comptable, `appli/soignee/questions-au-comptable.html#q15`, ajoutée à sa demande du 27 décembre 2026) : le prorata reste, sauf si sa comptable dit qu'un acompte paie une partie précise des travaux (il faudrait alors un réglage par devis) | lui, avec sa comptable |
| « Total à payer » et « TVA x % » écrits en dur sur 6 écrans : du texte d'écran, que rien ne cherche, hors de la demande | lui, s'il veut un lot |
| `npm run niveau` annonce « 40 fichier(s) » pour 28 : il compte deux fois un fichier commité puis retouché (`scripts/_niveau-de-risque.mjs:65`, le diff et l'état mis bout à bout). Le niveau et les écrans n'en dépendent pas ; hors du lot | une session qui ouvre ce script |
