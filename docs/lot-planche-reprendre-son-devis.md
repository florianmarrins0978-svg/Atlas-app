# Planche : reprendre son devis (26 et 27 décembre 2026)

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
| « virement, chèque, espèces » sur sa capture | **son réglage, pas un défaut** | son PDF ne nomme aucun moyen de paiement (`pdftotext` : rien) ; c'est l'un des trois choix de l'appli (`src/lib/modalites-paiement.ts:65`), et il l'a confirmé le 27 décembre : « c'était déjà choisi dans les réglages » |
| une demande d'apparence se dessine d'abord | **planche faite** | `CLAUDE.md` §3 bis ; `appli/soignee/reprendre-son-devis.html`, en tête de `appli/essais.html` |
| rien dans `src/` | **vrai** | `git diff --stat origin/main -- src` : vide |

Ce que la planche a supprimé : rien dans l'appli. Elle ne touche que
`appli/` ; la correction de fond viendra avec le lot de code, sur sa
validation. Dans la planche elle-même, la version finie a retiré : le script
écrit en ligne dans `composer.mjs` (il vit dans `planche.js`), le texte figé
en image de « Placer mon logo » (remplacé par des phrases en texte, qui se
réécrivent), les images fixes de « Ce que reçoit son client » (remplacées par
la copie de la page laissée par le doigt), la retouche qui descendait la phrase
à la main (la place vient des phrases lues), et le « à 20 % » de la case TVA,
qui débordait.

## Ce que la planche montre (version finie, 27 décembre)

Posée sur les vrais écrans « L'allure de mes devis » et « Placer mon logo »,
figés sur la base de démonstration, et sur les vraies pages que l'appli compose
(`appli/scripts/reprendre-son-devis/`). La planche est publique : le devis
d'Aqua Plus, son logo et son client n'y sont pas. Deux devis inventés pour
Atelier Démo les remplacent, l'un de la même forme (logo à droite, cases
Numéro, Date, Référence, tableau encadré à six colonnes, totaux en cinq cases,
phrase verte sous les lignes), l'autre sans cases, avec deux phrases bleues :
une en italique sous le logo, une en gras en bas de la page.

| État | Ce qu'on voit |
|---|---|
| Son devis | le devis en cases, « Le donner à l'appli » |
| L'appli | le vrai écran ; « Photographier mon devis » mène à la lecture |
| Lu | le devis donné, encadré avec ce que la lecture a compté : « Logo », « 3 cases », « 6 colonnes », « TVA par taux », « 5 totaux », « Phrase ». Deux choix : « Garder la forme Cause », « Un tableau en cases » (« Vos colonnes, à vos mesures. ») |
| Forme Cause | le vrai « Placer mon logo ». Chaque phrase lue a sa ligne dans la carte, écrite dans sa police et sa couleur, avec son interrupteur : retirée, elle quitte la page et sa ligne reste pour la remettre. Toucher une phrase, sur la page ou à sa ligne, la choisit : son texte se réécrit, les outils disent sa police, sa taille, gras ou italique, centrée ou non. « Ajouter un texte » en pose un neuf. Le logo et les phrases se tirent du doigt, et s'agrandissent par la poignée de leur coin, comme dans le vrai écran (le logo en largeur, la phrase par sa taille de police, que les outils affichent) ; « En fond de page » montre le filigrane. « Valider le devis » : la page que reçoit son client, copiée telle que le doigt l'a laissée (une phrase retirée n'y est pas) |
| Son tableau | la page de M. Faucher dans le tableau en cases de l'appli, **avec les colonnes lues sur son devis** : leurs intitulés tels qu'écrits et leurs largeurs. « Montant HT » y est lu « Montant H », exprès, pour le geste qui corrige. Toucher un intitulé (dans la bande ou sur la page) ouvre sa feuille : l'intitulé se réécrit et se voit changer sur la page, « Remettre » rend celui de l'appli, « Ce qu'elle montre » choisit la donnée (ou « Rien », case vide : c'est le cas de Remise, Référence, Code, que l'appli n'a pas ; « Ref » montre la référence de la ligne, la faïence venue d'un prix fournisseur porte la sienne, le travail n'en a pas), « Retirer la colonne ». « Ajouter une colonne » en pose une avec la première donnée libre. Un intitulé vidé revient à l'ancien. Ce qu'un devis doit porter (numéro, date, désignation, quantité, prix unitaire, total HT, TVA, TTC) ne se retire pas et ne se vide pas : « Obligatoire sur un devis : elle reste. » Les traits et la barre règlent largeurs et hauteurs des quatre parties (Cases, Lignes, TVA, Totaux). La case TVA par taux se retire tout entière et se remet. « Placer le logo et les phrases » ouvre « Placer mon logo » sur cette forme ; « Valider le devis » : « Tous vos prochains devis auront cette forme » |
| Placer sur le tableau | le vrai « Placer mon logo », la page en cases dessous (ses colonnes et mesures telles que réglées), le logo où la lecture l'a trouvé, la phrase verte ; ce qui s'y fait se retrouve sur la page validée |
| Un autre devis | deux phrases bleues, pas de cases : la lecture encadre le logo et les deux phrases, un seul choix ; dans « Placer mon logo », deux lignes, chacune gardée ou retirée |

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

## Ce que le code devra trancher (les lots suivants, sur sa validation)

- **La lecture rend toutes les phrases** : une liste `phrases`, chacune avec
  son texte, sa couleur, sa police, sa taille, gras ou italique, centrée ou
  non, et son cadre sur la page, à la place du seul `pied`. Le filtre des
  coordonnées reste (`lire-allure-devis.ts:109` et `:118`) : une phrase qui
  porte un SIRET, une adresse ou une mention légale n'est pas une phrase à
  reposer.
- **Plusieurs textes posés** : `texte` devient une liste, chaque texte avec sa
  place, son style et `visible` (retiré, il reste dans la liste pour être
  remis). Sa place peut descendre sous les lignes (`bornerTexte` ne le tient
  plus dans l'en-tête). L'ancien `texte` se lit comme le premier, rien n'est
  perdu (en deux temps, `.claude/rules/deployment-safety.md`).
- **La phrase reprise ne va plus dans « Notes / conditions »** : posée, elle
  n'y est plus recopiée, sans quoi elle sortirait deux fois. `textePied` reste
  pour ce qu'il écrit lui-même.
- **La lecture d'un devis en cases rend ses colonnes** : pour chaque partie
  (cases du haut, lignes, totaux), les intitulés écrits et leurs largeurs. Le
  PDF d'un logiciel les porte avec leur place exacte (pdf.js, déjà dans
  l'appli) ; une photo les approche. Chaque intitulé se range sous une donnée
  de l'appli par une règle pure de `src/lib/` (la planche en joue une :
  `RANGER`, `composer.mjs`), jamais par l'IA seule : ce qui ne se range sous
  rien devient une case vide, jamais une donnée devinée.
- **Le réglage de la forme** : `forme` (Cause ou en cases) et, pour chaque
  partie, sa hauteur et ses colonnes (intitulé, donnée ou rien, largeur),
  bornées par une règle pure : largeur d'une partie constante, une colonne pas
  plus étroite qu'un minimum, la dernière colonne d'une donnée obligatoire
  intouchable.
- **Les données que le tableau peut montrer**, déjà en base sauf une : numéro,
  date d'émission, validité (`date_validite`), titre du devis ; désignation,
  quantité, unité, prix unitaire, total HT, taux de TVA, total TTC de chaque
  ligne ; par taux, la base HT et la TVA ; total HT, TVA, TTC, acompte (son
  pourcentage des conditions, `acompte_pourcent`, sur le TTC), main d'œuvre
  (`main_doeuvre_ht`).
- **La référence d'une ligne, la seule donnée neuve** : une colonne
  `reference` sur la ligne, vide permise (étendre d'abord). Elle se remplit
  seule quand il chiffre une ligne depuis un prix fournisseur : c'est là que
  le prix choisi est connu (`choisirUnPrixDAchatAction`,
  `src/app/chantiers/[id]/devis-complet/actions.ts:213`), et le prix porte déjà
  sa référence (`prix_achat.reference`, `src/server/db/schema.ts:5071`).
  Aujourd'hui elle ne suit pas la ligne : aucune ligne ne garde le prix d'où
  elle vient (recherche de `prixAchatId` dans `src/` et `drizzle/` : la seule
  action ci-dessus, qui ne l'écrit pas). Elle se tape aussi à la main sur la
  ligne ; sans référence, la case reste vide.
- **La case TVA par taux** : une quatrième partie, rien d'obligatoire (la TVA
  est dans les totaux), retirée ou remise d'un geste.
- **La seconde mise en page dans le PDF** : les trois parties aux mesures
  réglées, mêmes mentions, mêmes conditions, même signature ; ce qui est sous
  le tableau suit sa fin, un devis long passe sur deux pages.
- **« Placer mon logo » sert les deux formes** : sous ses pièces, la page de la
  forme choisie ; chaque phrase garde sa poignée d'agrandissement, comme le
  logo et le texte d'aujourd'hui.
- **Le fond** : quand la photo n'en a pas, la reprise propose la page sans
  fond ; « Remettre le logo comme aujourd'hui » rend l'ancien.
- **Les suites** : la lecture sur des réponses enregistrées (une phrase en
  haut, une en bas, une avec un SIRET refusée ; un tableau à six colonnes, un
  intitulé mal lu), la règle qui range les intitulés, celle des mesures et des
  obligatoires, les pages rendues des deux formes, et le parcours de « Placer
  mon logo » et du tableau.

## Ce qui reste ouvert, et qui le tranche

- **Lui** : valider la planche finie ; le code ne commence qu'après (sa
  consigne du 27 décembre). L'ordre proposé : la forme Cause avec toutes les
  phrases d'abord, le tableau en cases ensuite.
- **Lui** : les colonnes que l'appli n'a pas (Remise, Référence, Code) sont
  gardées vides, comme lues, pour que la page ressemble à la sienne ; un
  toucher les retire. S'il préfère qu'elles partent d'office, c'est une ligne
  de la règle.
- Tranché le 27 décembre : la case TVA par taux est gardée, et se retire.
- Tranché le 27 décembre : « Ref » montre la référence de la ligne (la donnée
  neuve, plus haut).
- Tranché : « virement, chèque, espèces » était son réglage.
- Tranché : la remise par ligne n'existe pas dans l'appli ; l'ajouter serait
  un lot à part, s'il le demande.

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

- **Le tableau est celui de l'appli**, le même cadre pour tous : la lecture
  n'a pas à recopier un dessin, seulement à remplir ce cadre. Les mesures se
  règlent des trois parties de la même façon : sa critique de la première
  planche (les lignes se réglaient, les cases du haut et les totaux non) est
  levée.
- Corrigé le lendemain par sa demande suivante (plus bas) : les colonnes et
  leurs intitulés ne sont plus d'office ceux de l'appli ; la lecture les lit
  sur son devis, et tout s'y corrige.
- **La dictée et les prix fournisseurs ne sont pas touchés** : le tableau en
  cases est un cadre, ses cases se remplissent des lignes du devis comme la
  forme Cause.
- La page « comme Word » (chaque texte déplacé et mis en forme) n'est pas
  retenue pour le tableau. Le logo et les phrases gardent leurs gestes de
  « Placer mon logo ».

## Sa demande du 27 décembre : la planche finie, ses colonnes lues, tout modifiable

> Oui, virement, chèque, espèce, c'était déjà choisi dans les réglages. Fais-moi la planche 100% finie. Et une fois qu'on a la planche finale, qu'on l'a validée, ainsi tu pourras coder. Et comme je t'avais demandé sur la planche, il faut pouvoir aussi changer les intitulés. Donc désignation, prix, machin, etc. Pas les lignes pas les lignes du devis avec les tâches, mais seulement les intitulés des colonnes et des lignes. Par exemple, s'il s'est trompé sur prix hors taxe, qu'il a mal lu et qu'il a écrit prix hors, tu vois, qu'il puisse cliquer et réécrire prix hors taxe.

> Et oui, je pense qu'il faut que l'outil comprenne simplement que la photo du devis qu'on vient de lui envoyer, c'est un devis sous format tableau, et que du coup tout de suite ils se mettent à modifier, à comprendre qu'il y a 6 lignes et 4 colonnes par exemple, enfin plutôt des colonnes, en bref tu m'as compris. Comme ça pour lui c'est plus simple, surtout si tout est modifiable.

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| l'outil comprend que c'est un tableau, et combien de colonnes | **fait** | la lecture rend ses trois parties et leurs colonnes, intitulés et largeurs mesurés sur la page donnée (`photographier.mjs`, `cadres.json`) ; « Lu » l'affiche : 3 cases, 6 colonnes, 5 totaux |
| les intitulés des colonnes se réécrivent | **fait, partout** | les cases du haut, les colonnes des lignes, les cases des totaux ; touchés dans la bande ou sur la page ; « Montant H » mal lu exprès pour le montrer |
| « tout modifiable » | **fait pour le cadre** | intitulés, ce que chaque colonne montre, retirer, ajouter, largeurs, hauteurs ; logo et phrases placés sur la forme tableau. Ce qu'un devis doit porter ne se retire pas |
| les lignes du devis ne se touchent pas | **tenu** | elles viennent de l'appli (la dictée, les prix fournisseurs) ; le tableau n'en change que la mise en page |
| toutes les phrases, chacune gardée ou retirée | **fait** | une ligne par phrase dans « Placer mon logo » ; l'autre devis en a deux |

Un choix fait à sa place, à dire : une colonne lue que l'appli ne sait pas
remplir (Ref, Remise) reste, vide, pour que la page ressemble à la sienne. Un
toucher la retire. La lecture qui range un intitulé sous une donnée de l'appli
est une règle, pas l'IA : un intitulé mal rangé se corrige d'une pastille, il ne
met jamais une donnée fausse dans une case.

## Ses trois remarques suivantes (27 décembre)

> C'est bien par contre si la réf il y a un numéro comment on fait ? Et le logo et la phrase faut pouvoir l'agrandir comme c'est déjà le cas avec notre devis

> Garde aussi le tableau case tva par taux et si l'utilisateur veux le supprimer faut qu'il puisse le faire

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| une référence par ligne | **une donnée neuve, remplie seule depuis ses prix fournisseurs** | le prix fournisseur a sa référence (`schema.ts:5071`) mais la ligne ne la garde pas ; elle se copie au moment où il chiffre la ligne depuis ce prix (`devis-complet/actions.ts:213`), ou se tape. Dans la planche, la colonne Ref montre FAI2020 sur la faïence, rien sur le travail |
| agrandir le logo et la phrase | **la poignée du vrai écran, remise** | la planche l'avait retirée avec le cadre figé ; elle revient au coin de la pièce prise, comme dans « Placer mon logo » aujourd'hui (son aide, « Tirez son coin pour l'agrandir », lue sur l'écran figé) |
| la case TVA par taux, gardée et supprimable | **fait** | une quatrième partie, lue sur son devis (Code, Base, Taux, TVA) ; « Retirer la case TVA » l'ôte de la page, « Remettre la case TVA » la rend |

Ce que la correction a supprimé : la phrase de la planche qui disait la case
TVA « pas reprise », et la colonne Ref « vide, que l'appli n'a pas ». Rien
dans l'appli.

## Les contrôles

- La planche finie parcourue par
  `appli/scripts/reprendre-son-devis/parcourir.mjs`, à 390 px, chaque geste
  touché, 76 gestes ; gestes sans réponse : 0 ; erreurs : aucune. Ce que le
  parcours a lu, entre autres :
  - « Lu » : `Logo, 3 cases, 6 colonnes, TVA par taux, 5 totaux, Phrase` ; l'autre devis :
    `Logo, Phrase, Phrase`, un seul choix ;
  - les intitulés lus : `Ref | Désignation | Qté | Px unitaire | Remise |
    Montant H`, `NUMERO | DATE | REFERENCE`, `Total HT | TVA | Total TTC |
    Acompte | NET A PAYER` ;
  - « Montant H » réécrit en « Montant HT » ; Ref montre la référence (`· · ·
    FAI2020 ·`), passé à l'unité (`u u u m² u`), rendu à la référence et à
    l'intitulé de l'appli « Réf. » ; Remise retirée ;
    Désignation refusée au retrait et à « Rien » ; un intitulé vidé revenu ;
    une colonne ajoutée (« Unité ») ; REFERENCE touchée sur la page, passée au
    titre du devis puis à « Objet » (« Salle de bain ») ; les trois parties,
    chacune un trait et sa hauteur tirés ; la case TVA lue (`Code | Base |
    Taux | TVA`, `1 915,00 € | 20 % | 383,00 €`), Code retiré, la case retirée
    puis remise, sa hauteur de 16 à 26 ;
  - les poignées : le logo de 120,28 à 160,28 px, la phrase de 14 à 21 points
    (les outils le disent) ; la page reçue n'emporte pas la poignée ;
  - la forme Cause : la phrase tirée (455,86 → 415,86 px), retirée (sa ligne
    reste), remise, réécrite ; un texte ajouté, réécrit « Garantie
    décennale », tiré, retiré ; la page reçue ne porte que « Le jardin qui
    pousse » ;
  - sur le tableau : le logo tiré, la phrase retirée, le filigrane allumé ; la
    page validée garde le logo à sa nouvelle place et sa nouvelle largeur, la
    case TVA, le filigrane, pas de phrase, pas de cadre d'or, les intitulés
    réécrits et les largeurs `47 255 51 59 73 56` ;
  - l'autre devis : la seconde phrase choisie, ses outils disent « Lora 12,
    gras, centré » ; retirée, la page reçue ne porte que la première.
- Défauts trouvés au parcours et corrigés : l'onglet « Le texte » ou « Le
  logo » lu à l'envers sur l'autre devis (son allure se lit désormais à
  `aria-pressed`) ; la copie de la page reçue prenait l'ombre des images de la
  planche ; la feuille d'un intitulé cachait le tableau (la page remonte
  au-dessus, l'intitulé ouvert se marque d'or) ; une phrase centrée perdait son
  centre en s'allongeant ; deux noms de cadres de « Lu » se chevauchaient ; le
  « à 20 % » de la case TVA débordait ; la bande de la case TVA, étroite,
  coupait ses chiffres (une partie étroite s'étale désormais sur toute la
  largeur) ; « Remettre la case TVA » était de la couleur d'un retrait.
- Aucune suite de l'appli jouée : rien dans `src/`. `npm run niveau` : niveau
  1, « rien qui s'exécute ». La revue des oublis vise les lots de code
  (`CLAUDE.md`, première règle, point 5) : pas jouée sur une planche.
