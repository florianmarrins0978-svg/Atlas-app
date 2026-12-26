# Planche : reprendre son devis (26 décembre 2026)

## La demande

Le devis d'Aqua Plus donné à « Photographier mon devis », sa capture de « La
facture EXEMPLE », puis :

> Il m'a repris les logos. Alors, d'un côté, c'est bien. Mais moi, je pense qu'il y a certaines entreprises où ça va pas leur suffire. Qu'ils reprennent les logos, c'est une chose. Mais il y a également une phrase en vert sous les lignes du devis. Et je pense que cette phrase-là, il faut la reprendre aussi. En fait, quand l'utilisateur donne son devis pour être repris, je pense que l'application doit vraiment reprendre exactement son en-tête. Que ça fasse une photocopie de son devis. Est-ce que ça c'est possible ou est-ce que on est obligé de garder le format de nos devis à nous? C'est-à-dire que si eux avant, comme là dans le devis, c'était des encadrés avec des colonnes et que ça formait une sorte de tableau, est-ce qu'on peut reprendre ce format-là ou est-ce que ça risque d'être trop compliqué et de poser des problèmes? Auquel cas, on garde que les logos, comme on fait déjà, et les phrases qu'il y a en plus. Pose-moi des questions si tu as besoin d'avoir plus d'informations avant de commencer quoi que ce soit.

Puis, après la réponse :

> Pour ce que tu proposes, je suis d'accord. L'idée est pas de corriger ce problème, mais surtout de corriger le problème de fond. C'est-à-dire que si un autre devis arrive avec une phrase en couleur à un autre endroit, il faut qu'il puisse la capter et la remettre. Avec la possibilité de la supprimer ou non. Car ce que j'aimerais, là dans la maquette que tu vas me faire, c'est que, admettons, je prends en photo ou je donne ce PDF du devis d'Aqua Plus dans l'application. Il me propose deux options. Soit il reprend seulement les logos, la phrase, et on garde la forme que l'application propose comme devis. Soit, si c'est en mode tableau, on lui propose un tableau avec les lignes et les colonnes qu'il peut déplacer à la main pour les agrandir ou les rapetissir. Les intitulés des colonnes qu'il peut modifier en cliquant dessus et en les réécrivant si jamais l'IA s'est trompée. Et ensuite il valide et auquel cas ça valide son devis. Et après pour tous ces devis ça sera sous cette forme là. Ou alors il décide de conserver notre forme et par exemple de pas mettre sa phrase en verte, là il la supprime, ou de la déplacer, ou comme il y a déjà, déplacer les logos et le fond de forme. Et pour le filigrane, je sais pas ce que tu veux dire là-dessus.

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| la phrase verte n'a pas été reprise | **elle l'a été, au mauvais endroit** | la lecture ne rend qu'une phrase, la formule du bas (`pied`, `src/server/ai/services/lire-allure-devis.ts:107` et `:296`) ; elle devient une ligne de plus dans « Notes / conditions » (`src/lib/conditions-documents.ts:271`), en noir, sans sa couleur ni sa place |
| une phrase sous les lignes, l'appli ne sait pas la poser | **vrai, c'est la racine** | un seul texte posé par page (`PlacesDuPapier.texte`, `src/lib/places-du-papier.ts:225`), et il est tenu dans l'en-tête : son haut ne descend pas sous 240 points, son bas pas sous la moitié de la page (`bornerTexte`, `:957`, `HAUT_MAX_EN_TETE` `:50`, `BAS_MAX_EN_TETE` `:58`) |
| une phrase en couleur ailleurs serait perdue | **vrai** | la consigne de lecture ne demande que le logo, le fond, les couleurs, la police, les conditions et ce `pied` (`lire-allure-devis.ts:107` à `:118`) : une phrase en haut, au milieu ou sous le tableau n'a aucune case où tomber |
| le filigrane de sa capture | **c'est l'interrupteur « En fond de page »** | le grand logo pâle derrière les lignes. Son devis Aqua n'en a pas. Quand la photo n'a pas de fond, l'appli garde celui qu'il avait (`placesDeLaPhoto`, `src/lib/logo-de-la-photo.ts:333`) ; s'il n'en avait pas, c'est la lecture qui en a vu un. Lequel des deux : pas vérifiable ICI, sa base est sur son espace |
| reprendre le tableau en cases | **faisable, c'est le plus gros morceau** | le PDF est dessiné à la main, une seule mise en page (`src/server/pdf/document-commun.ts`, 2 527 lignes) : la forme tableau en est une seconde, avec les mêmes blocs (mentions, conditions, signature) |
| ses colonnes « Ref » et « Remise » | **l'appli n'a pas ces données par ligne** | une ligne de devis porte libellé, quantité, unité, prix unitaire, montant, taux de TVA (`src/server/db/schema.ts:1915`) ; la remise existe pour tout le devis (`reductionPourcent`, `reductionMontant`), pas par ligne. Le tableau en cases de l'appli, retenu ensuite, ne les a pas |
| « virement, chèque, espèces » sur sa capture | **pas lu sur le devis Aqua** | son PDF a une couche de texte (8 189 caractères) et ne nomme aucun moyen de paiement (`pdftotext`, recherche de « virement », « chèque », « espèces », « paiement », « règlement » : rien). C'est l'un des trois choix de l'appli (`src/lib/modalites-paiement.ts:65`) : déjà dans ses réglages, ou dit par la lecture. À lui de dire |
| une demande d'apparence se dessine d'abord | **planche faite** | `CLAUDE.md` §3 bis ; `appli/soignee/reprendre-son-devis.html`, en tête de `appli/essais.html` |
| rien dans `src/` | **vrai** | `git diff --stat origin/main -- src` : vide |

Ce que la planche a supprimé : rien. Elle ne touche que `appli/` ; la
correction de fond viendra avec le lot de code, sur son choix.

## Ce que la planche montre

Posée sur les vrais écrans « L'allure de mes devis » et « Placer mon logo »,
figés sur la base de démonstration, et sur les vraies pages que l'appli compose
(`appli/scripts/reprendre-son-devis/`). La planche est publique : le devis
d'Aqua Plus, son logo et son client n'y sont pas. Deux devis inventés pour
Atelier Démo les remplacent, l'un de la même forme (logo à droite, cases
Numéro, Date, Référence, tableau encadré à six colonnes, phrase verte sous les
lignes), l'autre sans cases avec une phrase bleue en italique sous le logo.

| État | Ce qu'on voit |
|---|---|
| Son devis | le devis en cases, « Le donner à l'appli » |
| L'appli | le vrai écran ; « Photographier mon devis » mène à la lecture |
| Lu | le devis donné, encadré : Logo, Phrase, Tableau ; deux choix, « Garder la forme Cause » et « Un tableau en cases » (« Reprendre votre tableau » dans la première version) |
| Forme Cause | le vrai « Placer mon logo », la phrase verte posée en bas de la page, dans sa police et sa couleur. Le logo et la phrase se tirent du doigt ; « Un texte » la retire et la remet ; « En fond de page » montre le filigrane et dit ce que c'est ; « Valider le devis » montre la page que reçoit son client |
| Son tableau (refait après sa décision, plus bas) | la page de M. Faucher dans le tableau en cases de l'appli : les cases du haut (Numéro, Date), les lignes (les colonnes de l'appli), les totaux (Total HT, TVA, Total TTC). « Les cases », « Les lignes », « Les totaux », ou la partie touchée sur la page : elle s'encadre d'or et s'affiche en grand dessous ; un trait se tire pour élargir une colonne aux dépens de sa voisine, la barre du bas change la hauteur. Les titres sont ceux de l'appli, rien à réécrire. « Valider le devis » : « Tous vos prochains devis auront cette forme », et « Revenir à la forme Cause » |
| Un autre devis | sa phrase bleue en haut, pas de cases : la lecture encadre le logo et la phrase, un seul choix, « Garder la forme Cause » |

## Ce que je recommande

- **La forme Cause d'abord** : elle règle la racine qu'il nomme (toute phrase
  en couleur, où qu'elle soit, captée, posée, retirable) sans toucher au moteur
  du PDF. Confiance haute.
- **La forme tableau ensuite, en second lot** : une seconde mise en page du
  PDF, plus les colonnes réglables. Confiance moyenne sur l'effort : c'est la
  moitié de `document-commun.ts` à doubler pour les blocs du tableau.
- **Pas de photocopie** : copier l'image de son ancien en-tête figerait ses
  anciennes coordonnées, son ancien numéro, et rien ne se corrigerait. Le logo,
  les phrases et la forme du tableau se reprennent ; l'identité reste celle de
  ses réglages.

## Ce que le code devra trancher (les lots suivants, sur son choix)

- **La lecture rend toutes les phrases** : une liste `phrases`, chacune avec
  son texte, sa couleur, sa police, sa taille, gras ou italique, et son cadre
  sur la page, à la place du seul `pied`. Le filtre des coordonnées reste
  (`lire-allure-devis.ts:109` et `:118`) : une phrase qui porte un SIRET, une
  adresse ou une mention légale n'est pas une phrase à reposer.
- **Plusieurs textes posés**, chacun avec son ancre : l'en-tête (les bornes
  d'aujourd'hui) ou le bas de la page, au-dessus du pied. `texte` devient une
  liste ; l'ancien `texte` se lit comme le premier, rien n'est perdu (en deux
  temps, `.claude/rules/deployment-safety.md`).
- **La phrase reprise ne va plus dans « Notes / conditions »** : posée, elle
  n'y est plus recopiée, sans quoi elle sortirait deux fois. `textePied` reste
  pour ce qu'il écrit lui-même.
- **Le fond** : quand la photo n'en a pas, la reprise propose la page sans
  fond ; « Remettre le logo comme aujourd'hui » rend l'ancien.
- **Le tableau en cases** (sa décision, plus bas) : un réglage `forme` (Cause
  ou en cases) et les mesures des trois parties (largeur de chaque colonne,
  hauteur), bornées par une règle pure (une colonne pas plus étroite qu'un
  minimum, la largeur d'une partie constante) ; la lecture ne dit que « en
  cases ou non » ; la seconde mise en page dans le PDF, mêmes colonnes, mêmes
  mentions, mêmes totaux.
- **Les suites** : la lecture sur des réponses enregistrées (une phrase en
  haut, une en bas, une avec un SIRET refusée), la règle des textes posés, les
  pages rendues des deux formes, et le parcours de « Placer mon logo ».

## Ce qui reste ouvert, et qui le tranche

- **Lui** : le tableau en cases refait, puis le go du code (la forme Cause
  d'abord, le tableau en cases ensuite).
- « Ref » et « Remise » par ligne : tranché par sa décision, le tableau de
  l'appli ne les a pas. Les ajouter aux lignes reste possible plus tard, en
  lot à part, s'il le demande.
- **Lui** : « virement, chèque, espèces », choisi par lui avant, ou pas. Sinon,
  la lecture l'a dit sans le lire, et c'est un défaut à corriger.

## Sa question suivante : une page comme Word, est-ce faisable ? (26 décembre 2026)

> Le problème, il est que là, sur ta maquette, c'est que je peux modifier les lignes du devis, mais je peux pas modifier les cases qui sont en haut. [...] je pense que si on fait ça, c'est soit on peut modifier toute la page, tout modifier, tout supprimer, tout déplacer, soit il faut rien faire.

> L'idée, c'est un peu, lorsqu'il scanne son devis, on reprend un peu tout, et après, ça fait un peu comme s'il était sur une page Word, quoi. Il doit pouvoir cliquer sur chaque texte, l'agrandir, le rapetissir, le déplacer, avoir du coup le bandeau qui s'affiche pour pouvoir changer la police, mettre en gras, etc. Les colonnes, les agrandir, les rapetissir. Mais est-ce que ça, c'est pas utopique et infaisable? Parce qu'il faut pas que ça marche sur un ou deux devis, mais qu'il y a 80% des devis qui ne fonctionnent pas [...] et il faut surtout pas que ça nous fausse la suite, parce que on a un peu des devis connectés lorsque l'on dicte. Si on a enregistré des prix dans les fournisseurs, il faut que ça continue de fonctionner même en reprenant leur devis.

Sa critique de la planche est juste : les titres des colonnes se corrigent, les
cases du haut et des totaux non. Une page modifiable à moitié laisse une
erreur de lecture sans remède.

Faisable, à trois conditions, dans cet ordre de priorité :

1. **Le cadre et les données restent séparés, comme un publipostage.** La
   reprise ne produit qu'un modèle : où va chaque bloc, sa police, sa taille,
   ses titres, la largeur des colonnes. Les lignes, les prix, le client, le
   numéro et les totaux viennent de l'appli à chaque devis. C'est déjà la
   règle de la lecture (`src/app/reglages/documents/actions.ts:547`,
   `src/server/ai/services/lire-allure-devis.ts:117` : jamais les lignes ni
   les prix). La dictée et les prix fournisseurs ne passent jamais par le
   modèle : ils ne peuvent pas en être faussés.
2. **Deux sortes de textes dans l'éditeur.** Les textes fixes (ses phrases,
   « NUMERO », « Total HT ») se réécrivent. Les champs (le client, la date, une
   ligne, un total) se déplacent, s'agrandissent, changent de police, mais leur
   contenu vient du devis. Danger principal de la reprise : un texte de
   l'ancien devis (le nom de l'ancien client, un ancien montant) pris pour un
   texte fixe et imprimé sur tous les devis suivants. Tout ce qui porte un
   montant, une date ou une coordonnée devient un champ ou part ; l'aperçu se
   fait sur un de ses vrais devis avant de valider.
3. **L'IA propose, il corrige.** L'éditeur existe avant la lecture : une
   mauvaise lecture coûte quelques retouches, jamais un devis faux ; une
   lecture vide part de la forme Cause. La part des devis « qui marchent »
   dépend alors de l'éditeur, pas de l'IA. Un PDF sorti d'un logiciel porte
   son texte avec sa place exacte, lu sans deviner (pdf.js, déjà dans l'appli :
   `src/server/import/lire-piece.ts:76`) ; une photo reste approchée. La part
   des deux chez ses artisans : inconnue.

Garde-fous qui restent : les mentions obligatoires (numéro, date, ses
coordonnées, le client, le détail des lignes, les totaux HT, TVA et TTC) se
déplacent, ne se suppriment pas ; ce qui est sous le tableau suit sa fin,
puisqu'un devis long passe sur deux pages.

L'effort, en étapes livrables seules : la forme Cause avec toutes les phrases ;
tous les textes de l'en-tête et du pied déplaçables, avec le bandeau qui existe
déjà pour le texte de « Placer mon logo » ; le tableau et ses colonnes ; le
moteur du PDF qui dessine depuis le modèle, le plus gros morceau ; la lecture
qui pré-remplit le tout, en dernier.

## Sa décision : un tableau prêt dans l'appli (26 décembre 2026)

> Oui, je pense que tu as raison, parce que de toute façon, un tableau, c'est un tableau. Donc il n'y a pas besoin que à chaque fois l'appli reprenne exactement le même tableau que celui du devis, mais il faut que grosso merdo ça soit le même, que nous on ait un tableau déjà prêt, j'en sais rien moi, enregistré peut-être dans l'appli, et que après juste ils puissent, comme on a fait, donc rapetissir ou agrandir les lignes et les colonnes, et puis en soi un tableau est un tableau.

Ce que ça change :

- **La lecture ne recopie plus le tableau** : elle dit seulement que le devis
  était en cases, et l'appli propose son tableau en cases. Une question à
  laquelle l'IA répond juste presque toujours, au lieu de six titres et six
  largeurs à deviner : l'inquiétude des « 80 % de devis qui ne marchent pas »
  tombe pour le tableau. Confiance haute.
- **Les colonnes et les titres sont ceux de l'appli**, pour tous : plus de
  colonne vide (Réf, Remise), plus de titre à corriger. Seules les mesures se
  règlent, des trois parties de la même façon : sa critique de la première
  planche (les lignes se réglaient, les cases du haut et les totaux non) est
  levée.
- **La dictée et les prix fournisseurs ne sont pas touchés** : le tableau en
  cases est un cadre, ses cases se remplissent des lignes du devis comme la
  forme Cause.
- La page « comme Word » (chaque texte déplacé et mis en forme) n'est pas
  retenue pour le tableau. Le logo et les phrases gardent leurs gestes de
  « Placer mon logo ».

## Les contrôles

- La planche parcourue par `appli/scripts/reprendre-son-devis/parcourir.mjs`, à
  390 px, chaque geste touché : les deux devis, la lecture, les deux choix, la
  phrase et le logo tirés, le filigrane allumé puis éteint, la phrase retirée
  puis remise, « Valider le devis » ; puis le tableau en cases refait : les
  trois parties choisies tour à tour, chacune un trait et sa hauteur tirés
  (Désignation de 220 à 194 points, lignes de 14 à 24 ; Numéro de 150 à 185,
  cases de 20 à 30 ; Total HT de 112 à 138, totaux de 24 à 34), la partie
  touchée sur la page, la page finale qui garde les mesures sans le cadre
  d'or, « Revenir à la forme Cause ». 34 gestes ; gestes sans réponse : 0 ;
  erreurs : aucune.
- Un défaut trouvé au parcours et corrigé : le message du filigrane effaçait
  celui du geste suivant (son propre minuteur) ; il passe désormais par le
  message commun de la planche. Puis, sur le tableau refait : les poignées des
  traits, rognées par le bord de la bande, ont reçu leur place.
- Aucune suite de l'appli jouée : rien dans `src/`. `npm run niveau` : niveau
  1, « rien qui s'exécute ».
