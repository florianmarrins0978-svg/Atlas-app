# La partie fournisseurs : devis reçus, prix ajoutés (16 décembre 2026)

Sa demande, avec la capture d'un devis reçu affiché entre deux bandes noires :
*« Corrige-moi la partie fournisseur, le devis s'affiche en noir et je ne peux
pas zoomer dessus. Fais-moi une batterie de tests pour la partie fournisseur,
simule plusieurs devis, vois si les prix s'ajoutent correctement, vérifie et
corrige chaque étape. »*

## Ce qui est corrigé

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| Le devis s'affiche en noir | **corrigé**. Les bandes sont DANS le fichier : c'est la capture d'écran d'un PDF ouvert dans la visionneuse sombre du téléphone. Cause la montrait telle quelle, dans un cadre de 340 px sous la liste | `src/lib/bandes-d-une-capture.ts` |
| On ne peut pas zoomer | **corrigé**. « Voir » ouvre maintenant le devis dans la visionneuse de Cause, comme une facture : deux doigts ou deux touches agrandissent, « Page entière » le rend entier, la flèche ramène à la fiche, sur ses devis | `FournisseursPartenaires.tsx`, `VisionneusePdf.tsx` |
| Le PDF d'un devis | **corrigé**. Il s'ouvrait dans un nouvel onglet ; il s'ouvre dans la même visionneuse | `src/lib/visionneuse-pdf.ts` |
| « Donnez son nom. » en rouge sous les devis | **corrigé**. C'était le refus de la partie Prix (« Ajouter ce prix » sans nom), resté affiché en changeant de partie | `FournisseursPartenaires.tsx` |
| Revenu d'un second devis, la fiche se rouvrait sur « Prix » | **corrigé, trouvé par les tests**, sur la version construite seulement. Le journal de la flèche gardait deux traces de la même fiche (ouverte, puis passée sur Devis) et revenait à la plus ancienne. Il n'en garde plus qu'une, la dernière ; le planning avait la même pente | `src/lib/journal-de-navigation.ts` |
| Un devis PDF de plus de 4 pages | **corrigé, trouvé par les tests**. Il était refusé avec le message des attestations : « une attestation en tient une ou deux » | `src/app/reglages/fournisseurs/actions.ts` |
| Les prix lus sur un devis | **4 défauts corrigés, trouvés par les tests** (ci-dessous) | `src/lib/devis-fournisseur-lu.ts`, `src/lib/import-tarifs.ts` |

### Les quatre défauts de prix

| Ce qui était lu | Ce qui s'ajoutait | Ce qui s'ajoute |
|---|---|---|
| 50,50 € avec 7 % de remise | 46,96 € | **46,97 €** (le calcul passait par des nombres à virgule flottante) |
| 0,125 € (prix à trois décimales) | 0,12 € | **0,13 €** |
| une ligne à 0,00 € sur une photo | un prix à 0,00 € | **écartée**, comptée « à taper » |
| « 235,00 € HT » sur une photo | ligne écartée | **235,00 €** |

Le serveur relit chaque prix avec la même règle avant de l'écrire : un prix à
zéro envoyé par le navigateur est refusé comme il l'aurait été sur le devis.

### Ce que fait la découpe, et ce qu'elle ne fait pas

- elle ne retire qu'une bande **uniforme et plus sombre que le papier**, d'au
  moins 2 % du côté : une marge blanche, une photo sur une table, un trait fin
  restent ;
- si la bande mangerait plus d'un quart de l'image, rien n'est coupé ;
- **le fichier gardé n'est jamais modifié** : la découpe ne se fait qu'à
  l'écran. L'original reste la preuve.

## La batterie fournisseurs

### Une suite navigateur neuve : `scripts/test-fournisseurs-devis-e2e.ts`

Treize étapes, par ses gestes, sur un écran d'iPhone, puis la base au centime :

1. le fournisseur se crée, sa fiche s'ouvre à son adresse ;
2. un devis CSV de six lignes : quatre lues au centime (dont 1 234,56 € écrit
   « 1 234,56 € HT » et 0,125 € arrondi à 0,13 €), deux annoncées « à taper »
   (0,00 € et « sur demande ») ; **rien n'est écrit avant son appui** ;
3. une ligne décochée : seuls les trois prix cochés arrivent, rattachés à leur devis ;
4. la partie Prix les montre ;
5. un second devis, **en Excel** : il ajoute ses deux prix sans toucher aux premiers ;
6. une facture : le prix de l'Albizia passe de 235 € à 249 €, l'ancien se lit
   barré ; le terreau au même prix ne se barre pas ; rien ne double ;
7. **sa capture refaite** (même taille, même teinte de bandes) : « Voir » ouvre
   la visionneuse, le cadre a la forme d'une page A4, les bandes sont parties ;
8. deux touches agrandissent, « Page entière » rend la page ;
9. la flèche ramène à la fiche, sur Devis ;
10. un PDF de cinq pages se garde, et ses cinq pages s'ouvrent ;
11. « Donnez son nom. » ne suit plus d'une partie à l'autre ;
12. un prix tapé à la main s'ajoute au centime ;
13. un devis déposé depuis la liste, sans fournisseur choisi : il crée le
    fournisseur et ses deux prix.

**Elle sait échouer** : rouge sur l'ancien code (étape 1), et rouge à l'étape
7 si la découpe saute, à l'étape 11 si le refus n'est plus effacé, à l'étape 10
sur l'ancien plafond de pages.

### Les suites sans navigateur

| Suite | Résultat |
|---|---|
| `test-devis-fournisseur-lu.ts` | 19 sur 19 (4 cas neufs, rouges avant la correction) |
| `test-import-tarifs.ts` | vert (1 cas neuf, rouge avant) |
| `test-bandes-d-une-capture.ts` (neuve) | 9 sur 9, vue rouge |
| `test-prix-achat.ts` | 22 sur 22 |
| `test-pieces-de-l-assistant.ts` | 9 sur 9 |
| `test-journal-de-navigation.ts` | vert (1 cas neuf, rouge avant : la fiche retouchée) |
| `test-visionneuse-pdf.ts` | vert |
| types, lint, tirets, flèches, nom Cause, code mort, couches, pansement | verts |

### Dans le lanceur des suites (version construite, comme la batterie)

**9 suites sur 9 au vert**, jouées par `npm run test:e2e -- --seulement` sur la
version construite : la suite neuve, les deux suites de tarifs voisines, et les
six qui éprouvent la flèche de retour (le journal a changé) :
`test-retour-page-davant`, `test-planning-vers-facture`,
`test-fiche-client-un-seul-visage`, `test-devis-sans-client`,
`test-dicter-dans-le-devis`, `test-reprise-chantier`. Ce n'est pas la batterie.

## Ce qui n'a pas été fait, et pourquoi

| | |
|---|---|
| la batterie complète | **pas lancée** : le lot touche aux prix, donc niveau 3, et elle attend ton « oui » |
| la lecture d'une photo ou d'un PDF par l'IA | **pas vérifiable ici** : ce poste n'a pas de clé. Sur ton espace, la lecture marche comme avant ; seul ce qu'elle rend est mieux relu |

## Ce qui reste ouvert, et qui le tranche

| Point | Qui |
|---|---|
| **Le même article sur deux devis du même fournisseur donne deux lignes de prix.** Le devis suivant ne remplace pas le précédent (seule une facture remplace). Au chiffrage, Cause propose le moins cher des deux, qui peut être l'offre la plus ancienne. Faut-il qu'un devis plus récent du même fournisseur remplace l'ancien prix, l'ancien barré, comme une facture ? | **toi** |
| « Ajouter ce prix », à la main, accepte 0,00 € et refuse « 8 € » tapé avec le signe | toi, si tu veux qu'on le change |
| Dans l'assistant, la photo d'un devis reçu s'ouvre encore dans l'ancienne visionneuse de photo, sans zoom | à faire, même correctif |
| Arrosage, « lire le devis d'un fournisseur » : même plafond de 4 pages, même message d'attestation | à faire, une ligne |
| Véhicules : un document de plus de 4 pages est refusé avec le message des attestations | à faire, une ligne |
