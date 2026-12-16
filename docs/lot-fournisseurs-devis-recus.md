# La partie fournisseurs : devis reçus, prix ajoutés (16 décembre 2026)

Sa demande, avec la capture d'un devis reçu affiché entre deux bandes noires :
*« Corrige-moi la partie fournisseur, le devis s'affiche en noir et je ne peux
pas zoomer dessus. Fais-moi une batterie de tests pour la partie fournisseur,
simule plusieurs devis, vois si les prix s'ajoutent correctement, vérifie et
corrige chaque étape. »*

## Le soir : ta réponse, et ta question « à la racine ? »

Tes mots : *« Oui un devis avec de nouveaux prix remplace l'ancien. Ne lance
pas de batterie. As-tu bien corrigé tous les problèmes à la racine ? »*

### Le devis qui remplace : codé

Un devis plus récent remplace le prix de l'article qu'il change, comme une
facture. Avant d'appuyer, tu vois l'ancien prix barré sous le nouveau, et tu
peux décocher la ligne d'un vieux devis. Ça vaut sur la fiche du fournisseur,
et quand tu déposes un devis depuis la liste puis le ranges chez un
fournisseur que tu as déjà. Deux prix du même article ne cohabitent plus, et
le chiffrage ne prend plus le vieux parce qu'il est le moins cher.
Fichiers : `src/app/reglages/fournisseurs/actions.ts` (`prendreLesLignes`),
`FournisseursPartenaires.tsx`.

### À la racine ? Non, pas tout : deux corrections ne l'étaient pas

Chaque correction relue, avec la question : est-ce que je l'ai réparée là où
elle naît, ou là où elle se voyait ?

| Correction | À la racine ? | Ce qui a été fait le soir |
|---|---|---|
| Les bandes noires | **oui**. Elles sont dans ton fichier ; la seule visionneuse des documents reçus les retire à l'écran. Le fichier gardé ne change pas : c'est la preuve de ce que le fournisseur a envoyé | rien |
| Le zoom, la flèche de retour | **oui**. Une seule adresse pour ouvrir un document reçu, celle des factures | rien |
| Le journal de la flèche | **oui**. Corrigé là où il range ses traces | rien |
| La remise, 0,125 €, « € HT », la ligne à 0,00 € lue | **oui**. Corrigé dans la règle qui lit un prix | rien |
| **Le prix tapé à la main** | **non**. Il passait par une SECONDE règle, qui prenait 0,00 € (le chiffrage l'aurait proposé partout, comme le moins cher) et refusait « 8 € ». Je l'avais laissée en te demandant ton avis : c'était une règle en double, donc une faute, pas un choix | **la seconde règle est supprimée** : un prix tapé, lu, ou le total d'une facture passent tous par la même. Test rouge d'abord (`test-prix-achat.ts`) |
| **Le devis PDF de cinq pages** | **non**. Le contrôle de tous les PDF avait le plafond d'une attestation (4 pages) comme valeur d'office ; j'avais seulement dit à la fiche du fournisseur de l'ignorer. Tout dépôt neuf aurait repris le piège, et le devis lu pour le plan d'arrosage l'avait déjà | **la valeur d'office est retirée** : chaque dépôt dit son plafond, sinon le code ne compile pas. Le devis de l'arrosage est réparé du même coup. Test rouge d'abord (`test-attestation-deposee.ts`) |
| « Donnez son nom. » sous les devis | **oui**. Le refus est la réponse au dernier geste ; changer de partie efface ce qui appartient à la partie quittée, comme le faisait déjà la lecture d'un devis | rien |

### Ce qui avait été dit et qui était faux

- La première version de ce document disait du PDF de cinq pages
  « **corrigé** ». Le défaut ne se voyait plus, mais sa cause restait en place.
- Elle disait « le serveur relit chaque prix avec la même règle ». C'était
  vrai pour un prix lu, **faux pour un prix tapé**.

### Ce qui n'a PAS été joué, sur ta consigne

| | |
|---|---|
| joué ici | types, lint, mémoire du dépôt, et les suites sans base : `test-prix-achat.ts` 23 sur 23, `test-attestation-deposee.ts` 8 sur 8, `test-devis-fournisseur-lu.ts` 19 sur 19, `test-facture-hors-atlas-lue.ts` 4 sur 4, `test-import-tarifs.ts`, `test-pieces-de-l-assistant.ts`, `test-journal-de-navigation.ts`, `test-bandes-d-une-capture.ts`, et les gardes (pansement, couches, code mort, tirets, flèches, nom Cause) |
| **pas joué** | la suite navigateur, dont les étapes du soir sont écrites (le devis qui remplace, le prix tapé à zéro, le dépôt depuis la liste chez un fournisseur que tu as) ; les suites avec base ; la batterie complète |

## Ce qui est corrigé (l'après-midi)

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| Le devis s'affiche en noir | **corrigé**. Les bandes sont DANS le fichier : c'est la capture d'écran d'un PDF ouvert dans la visionneuse sombre du téléphone. Cause la montrait telle quelle, dans un cadre de 340 px sous la liste | `src/lib/bandes-d-une-capture.ts` |
| On ne peut pas zoomer | **corrigé**. « Voir » ouvre maintenant le devis dans la visionneuse de Cause, comme une facture : deux doigts ou deux touches agrandissent, « Page entière » le rend entier, la flèche ramène à la fiche, sur ses devis | `FournisseursPartenaires.tsx`, `VisionneusePdf.tsx` |
| Le PDF d'un devis | **corrigé**. Il s'ouvrait dans un nouvel onglet ; il s'ouvre dans la même visionneuse | `src/lib/visionneuse-pdf.ts` |
| « Donnez son nom. » en rouge sous les devis | **corrigé**. C'était le refus de la partie Prix (« Ajouter ce prix » sans nom), resté affiché en changeant de partie | `FournisseursPartenaires.tsx` |
| Revenu d'un second devis, la fiche se rouvrait sur « Prix » | **corrigé, trouvé par les tests**, sur la version construite seulement. Le journal de la flèche gardait deux traces de la même fiche (ouverte, puis passée sur Devis) et revenait à la plus ancienne. Il n'en garde plus qu'une, la dernière ; le planning avait la même pente | `src/lib/journal-de-navigation.ts` |
| Un devis PDF de plus de 4 pages | **trouvé par les tests**. Il était refusé avec le message des attestations : « une attestation en tient une ou deux ». Corrigé l'après-midi chez l'appelant seulement, **à la racine le soir** (plus haut) | `src/server/pdf/attestation-deposee.ts` |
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
Le prix tapé à la main y passe aussi depuis le soir (plus haut).

### Ce que fait la découpe, et ce qu'elle ne fait pas

- elle ne retire qu'une bande **uniforme et plus sombre que le papier**, d'au
  moins 2 % du côté : une marge blanche, une photo sur une table, un trait fin
  restent ;
- si la bande mangerait plus d'un quart de l'image, rien n'est coupé ;
- **le fichier gardé n'est jamais modifié** : la découpe ne se fait qu'à
  l'écran. L'original reste la preuve.

## La batterie fournisseurs

### Une suite navigateur neuve : `scripts/test-fournisseurs-devis-e2e.ts`

Treize gestes l'après-midi (onze étapes dans le fichier : 1 à 10, et 4 bis ;
corrigé le 16 décembre au soir, la première version disait « treize étapes »),
par tes gestes, sur un écran d'iPhone, puis la
base au centime. Les ajouts du soir sont en gras : **écrits, pas encore joués**.

1. le fournisseur se crée, sa fiche s'ouvre à son adresse ;
2. un devis CSV de six lignes : quatre lues au centime (dont 1 234,56 € écrit
   « 1 234,56 € HT » et 0,125 € arrondi à 0,13 €), deux annoncées « à taper »
   (0,00 € et « sur demande ») ; **rien n'est écrit avant son appui** ;
3. une ligne décochée : seuls les trois prix cochés arrivent, rattachés à leur devis ;
4. la partie Prix les montre ;
5. un second devis, **en Excel** : il ajoute ses deux prix sans toucher aux premiers ;
   **5 bis. un devis révisé : l'engrais passe de 18,90 € à 19,90 €, l'ancien se
   lit barré, puis il est remplacé en base, pas ajouté à côté ;**
6. une facture : le prix de l'Albizia passe de 235 € à 249 €, l'ancien se lit
   barré ; le terreau au même prix ne se barre pas ; rien ne double ;
7. **sa capture refaite** (même taille, même teinte de bandes) : « Voir » ouvre
   la visionneuse, le cadre a la forme d'une page A4, les bandes sont parties ;
8. deux touches agrandissent, « Page entière » rend la page ;
9. la flèche ramène à la fiche, sur Devis ;
10. un PDF de cinq pages se garde, et ses cinq pages s'ouvrent ;
11. « Donnez son nom. » ne suit plus d'une partie à l'autre ;
12. un prix tapé à la main s'ajoute au centime ; **tapé à 0,00 €, il est
    refusé ; tapé « 8,90 € », il s'ajoute ;**
13. un devis déposé depuis la liste, sans fournisseur choisi : il crée le
    fournisseur et ses deux prix ; **un second devis du même négoce, rangé chez
    lui depuis la liste, montre l'ancien prix barré et le remplace.**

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
| la batterie complète | **pas lancée** : le lot touche aux prix, donc niveau 3, et elle attend ton « oui ». Le soir, tu as dit de ne rien lancer : la suite navigateur non plus |
| la lecture d'une photo ou d'un PDF par l'IA | **pas vérifiable ici** : ce poste n'a pas de clé. Sur ton espace, la lecture marche comme avant ; seul ce qu'elle rend est mieux relu |

## Ce qui reste ouvert, et qui le tranche

| Point | Qui |
| --- | --- |
| ~~Deux devis du même fournisseur, deux prix~~ | **tranché par toi le soir, codé** : le plus récent remplace |
| ~~« Ajouter ce prix » accepte 0,00 € et refuse « 8 € »~~ | **corrigé le soir**, à la racine |
| ~~Arrosage : devis fournisseur au plafond de 4 pages~~ | **corrigé le soir**, avec la racine |
| **Tes « oui »** : la suite navigateur fournisseurs, puis la batterie complète, puis `main` | **toi** |
| Dans l'assistant, la photo d'un devis reçu s'ouvre dans la visionneuse des photos, qui ne sait pas zoomer. Elle sert à six écrans (chantier, retours, fiche de sécurité…) : y ajouter le zoom change un geste partout, donc une planche d'abord | toi, sur planche |
| Calendrier de l'école et papiers d'un véhicule : un PDF de plus de 4 pages est refusé avec le message des attestations. Leur plafond est maintenant écrit chez eux, tel qu'il était | toi : quel plafond pour eux ? |
