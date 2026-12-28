# Planche : les acomptes à part (27 décembre 2026)

## La demande

> Je pense que les accompte ne doivent pas apparaître dans le calcule de tva et que seulement une fois la facture entièrement payer la on la rentre dans le calcule de tva ça évitera les problème et les incompréhensions comme on as la, et du coup les accompte doivent rentrer dans une catégorie apart dans le document comptable
> Va vérifier mais je pense qu'on peux faire comme ça

Puis, après ma réponse (le calcul ne peut pas changer, l'affichage oui) :

> Oui fait la planche pour ça

Puis, devant la variante A, avec sa capture :

> ce que je comprends pas, c'est que là, il y a marqué 3 règlements. Pourquoi il n'y en a que 2? Pourquoi, s'il y a marqué 3 règlements, en haut, tu laisses le montant total et tu listes les 3 règlements qu'il y a eu? Donc, s'il y a eu un règlement à 500 €, bah, tu mets 500 €. Si on a eu un à 100, tu mets 100. Si on a eu un à 44, tu mets 44. Et à côté, tu mets, du coup, le pourcentage de TVA. Je comprends pas pourquoi tu veux pas faire ça.

Puis, devant la variante C :

> Ok mais maintenant il faut expliquer pq il y a deux tva sur un paiement
>
> Et va vérifier que ça soit vraiment cette méthode là qu'il faut faire je te donne accès à tout les sites que tu veux regarde peux être aussi comment font les autres appli
> Pask si on fait un accompte a 20 et a la fin l'ensemble de la facture on régule ça peux être plus simple et plus compréhensible pour les utilisateurs

Puis, devant la variante D :

> Une facture à deux taux je choisis la D
> Et pour les accompte je veux que tu fasse aussi la D
>
> Met tout les montant en gras

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| sortir les acomptes du calcul de la TVA, attendre la facture soldée | **non : la loi l'interdit** | « c'est l'encaissement de chacun des acomptes qui donne ouverture à l'exigibilité de la TVA », les entrepreneurs de travaux nommés (BOFiP [BOI-TVA-BASE-20-20](https://bofip.impots.gouv.fr/bofip/283-PGP.html/identifiant=BOI-TVA-BASE-20-20-20181107) § 70) ; les sommes taxables sont « avances, acomptes, règlements pour solde » (même page, § 30) ; article 269, 2, c du code des impôts. `docs/QUESTIONS.md` § 20 le disait : la TVA est due « quand vous êtes payé ». Attendre le solde, c'est déclarer en retard : redressement et intérêts. Confiance : 95 % |
| une catégorie à part pour les acomptes dans le dossier comptable | **elle existe** | la rubrique « Acomptes reçus », compte 4191 (`src/lib/categories-comptables.ts:108`), dans le PDF (`src/server/pdf/dossier-comptable-pdf.ts:642`, `:1100`), l'Excel (`src/lib/excel-du-dossier.ts:96`, `:236`) et le fichier d'import de la comptable (`src/lib/fec-import.ts:181`) |
| « 3 règlements » mais deux lignes | **ses deux lignes sont les deux taux de la facture** | une rangée par taux dans la ligne de la facture (`src/app/termines/tva/TableauCalculette.tsx`, la grille sous « UNE LIGNE PAR PIÈCE ») ; le compte des règlements, c'est `p.lignes.length` (`src/app/termines/tva/collectee/page.tsx:95`). Reproduit ici : F2026-000003 réglée en 3 fois (529,35 €, 500,00 €, 44,65 €), deux rangées, 480,00 € à 20 % et 594,00 € à 5,5 % |
| ce qu'il appelle « acompte » | **deux choses pour lui, une seule pour l'appli** | l'appli n'écrit « Acompte » que pour l'argent reçu sur le devis, avant la facture (`collectee/page.tsx:93`) ; un paiement en plusieurs fois après la facture est un règlement de la facture, au compte client (411) chez la comptable. La planche garde ce sens, celui du dossier comptable |
| le total, puis les 3 règlements, chacun avec son taux | **faisable, avec une limite : sur une facture à deux taux, un règlement paie les deux** | le relevé compte déjà la TVA de chaque règlement (`releveTvaCollectee`, une ligne par paiement : 529,35 € donne 54,69 €, 500,00 € donne 51,66 €, 44,65 € donne 4,62 €, soit 110,97 €, la TVA de la facture au centime) ; mais chacun est réparti entre 20 % et 5,5 % au prorata (`partsDesReglements`, `src/lib/exigibilite-tva.ts`), son « taux » de la ligne vaut 11,52 % (`tauxTva`), qui n'est pas un taux légal. Ses deux taux s'écrivent donc à côté de chaque règlement ; sur une facture à un seul taux, le taux est unique. C'est la variante C |
| expliquer pourquoi un paiement a deux TVA | **fait au toucher, avec les chiffres** | dans C, toucher un règlement d'une facture à deux taux ouvre sous lui « Un règlement paie toute la facture, à proportion de ses taux : 45 % à 20 %, 55 % à 5,5 % », puis sa part à chaque taux (529,35 € : 236,58 € à 20 %, TVA 39,43 € ; 292,77 € à 5,5 %, TVA 15,26 €), calculée par la fonction de l'appli (`ventilerParTaux`, `src/lib/tva-par-taux.ts:235`) ; le toucher encore la referme. L'écran montre, il n'explique pas (`CLAUDE.md` § 3) : la phrase ne vient qu'au geste |
| la répartition au prorata est-elle la bonne méthode | **c'est celle du marché et du guide de la facture électronique ; aucun texte officiel ne tranche le partage entre taux** | voir « La méthode, vérifiée » ci-dessous. Confiance : 85 % que la comptable l'attend |
| sa méthode : l'acompte à 20 %, la facture de solde régularise | **défendable, jamais en retard d'un euro de TVA, mais pas la norme ; à faire valider par sa comptable** | voir ci-dessous ; dessinée dans la variante D |
| une facture à deux taux : la D | **son choix** | la variante D de « Une facture à deux taux » |
| la D aussi pour les acomptes | **dessinée** : l'acompte paie d'abord la part du devis au taux le plus haut | variante D de « Les acomptes ». Pour qu'il y ait quelque chose à voir, l'acompte du cas est passé sur un devis à deux taux (720,00 € TTC à 20 %, 990,00 € à 10 %) : 513,00 € tout à 20 %, TVA 85,50 €, au lieu de 216,00 € à 20 % et 297,00 € à 10 % (TVA 63,00 €) au prorata (`poser-le-cas.mjs`, `lire-les-reglements.mjs`). Ce mois déclare **22,50 € de plus** ; la facture finale en déclarera autant de moins, puisque la TVA du chantier ne change pas |
| tous les montants en gras | **fait dans les deux D** | chaque montant du tableau, détails compris (`enGras`, `composer.mjs`) ; les variantes écartées restent comme elles étaient (`CLAUDE.md` § 3 bis : elles racontent le chemin) |
| la D pour tous les artisans | **non : un réglage, la proportion restant le défaut** | `CLAUDE.md` § 3 : une règle qui dépend de la situation devient un réglage. Les autres logiciels et le guide de la facture électronique font la proportion ; la comptable d'un autre artisan l'attend. Dessiné dans « Mon entreprise », sous « Je reverse ma TVA aux impôts » (sujet « Le réglage ») |
| une demande d'apparence se dessine d'abord | **planche faite** | `CLAUDE.md` § 3 bis ; `appli/soignee/tva-acomptes-a-part.html`, en tête de `appli/essais.html` |
| rien dans `src/` | **vrai** | `git diff --stat origin/main -- src` : vide |

## Ce que la planche montre

Posée sur la vraie page « TVA collectée » de décembre, figée sur la base de
démonstration (`appli/scripts/tva-acomptes-a-part/`) : le cas de sa capture
(trois factures réglées en sept fois, `../tva-collectee-par-facture/poser-le-cas.mjs`,
rejoué tel quel) et un acompte de 513 € reçu le 10 décembre sur un devis
parti à deux taux (720,00 € TTC à 20 %, 990,00 € à 10 %).
Les noms et les montants sont inventés ; les règlements écrits dans B et C, et
leur TVA, sont lus par le relevé de l'appli (`lire-les-reglements.mjs`,
`reglements.json`).

| Choix | État | Ce qu'on voit |
|---|---|---|
| Les acomptes | Aujourd'hui | l'acompte « Garnier, Acompte 2026-000005 » mêlé aux factures |
| | **À part** | un intertitre « Factures » sur les factures, et sous elles « Acomptes reçus » avec l'acompte ; « Acompte » monte dans l'intertitre, la ligne garde « Devis 2026-000005 » |
| | **D**, sa méthode, acompte compris | à part, les factures en D, et l'acompte de 513,00 € tout à 20 % (TVA 85,50 €). Le toucher ouvre « Il va à la part à 20 % du devis (720,00 €), payée en premier. La facture finale le reprendra à 20 %. » « Par taux » et le total suivent : TVA du mois 338,80 € au lieu de 316,30 €, à 20 % 1 697,00 € (TVA 282,83 €), à 10 % 275,00 € (TVA 25,00 €). Tous les montants en gras |
| Une facture à deux taux (acomptes à part dans les trois) | Aujourd'hui | « 3 règlements », deux rangées |
| | **A** | la ligne de la facture porte son total encaissé (1 074,00 €, TVA 110,97 €), puis « dont à 20 % » et « dont à 5,5 % » en dessous, plus discrets |
| | **B** | ses règlements écrits sous le numéro (« 529,35 € le 21/12 », « 500,00 € le 23/12 », « 44,65 € le 23/12 »), ses rangées par taux comme aujourd'hui |
| | **D**, son choix | tous les montants en gras ; les mêmes règlements, payant d'abord la part à 20 % de la facture (480,00 €), puis la suivante : 529,35 € donne 480,00 € à 20 % et 49,35 € à 5,5 % (TVA 82,57 €), puis 500,00 € et 44,65 € tout à 5,5 % (26,07 € et 2,33 €). Calculé pour la planche (`lire-les-reglements.mjs`, `dAbord`) : l'appli ne le fait pas. La TVA de la facture, celle de chaque taux et le total du mois sont les mêmes qu'en C |
| | **C**, sa version | la ligne porte le total (1 074,00 €, TVA 110,97 €), puis une rangée par règlement : son jour, son montant, ses taux (« 20 % et 5,5 % » sur une facture à deux taux, « 20 % » sur une facture à un taux), sa TVA lue dans le relevé. La planche refuse de se composer si la TVA des règlements ne retombe pas sur celle de la facture |

| Le réglage | Mon entreprise | sous « Je reverse ma TVA aux impôts », sur son modèle : « Un acompte ou un règlement paie », puis « Chaque taux, à proportion » (un peu de chaque taux de la facture) ou « D'abord le taux le plus haut » (la part à 20 % d'abord, puis la suivante), cochée. Dessous : « Les règlements déjà reçus gardent leur TVA. Votre comptable valide ce choix. » Toucher une ligne la coche |

Le total (2 566,00 €, TVA 316,30 €) et « Par taux » ne bougent pas d'un centime
dans les huit états du relevé, sauf la D des acomptes, qui déplace 22,50 € de
TVA vers ce mois.

## La méthode, vérifiée (27 décembre 2026)

| Source | Ce qu'elle dit | Lu |
|---|---|---|
| BOFiP, rescrit [BOI-RES-TVA-000213-20251210](https://bofip.impots.gouv.fr/bofip/14730-PGP.html/identifiant=BOI-RES-TVA-000213-20251210), reprenant CJUE BUPA (C-419/02) et CE 24 février 2021 n° 429647 | un acompte n'en est un, pour la TVA, que si « une désignation précise, lors du versement de la somme, des biens ou services auxquels elle se rapporte » est faite. Sa TVA est donc celle des travaux qu'il paie | oui, la page |
| BOFiP [BOI-TVA-CHAMP-60-30-20230823](https://bofip.impots.gouv.fr/bofip/13877-PGP.html/identifiant=BOI-TVA-CHAMP-60-30-20230823) § 10 (déjà cité par la question 15) | un prix unique pour deux opérations se ventile entre elles pour appliquer à chacune son régime | oui, la page, plus tôt dans la session |
| FNFE-MPE et DGFiP, [fiche « Acomptes » de la facture électronique](https://fnfe-mpe.org/wp-content/uploads/2026/04/Fiche_Flash-Acomptes.pdf) (avril 2026) | la facture finale « doit prendre en compte » la TVA déjà versée sur l'acompte ; la DGFiP préfère la reprise de l'acompte « à la ligne ». Son exemple n'a qu'un taux : elle ne tranche pas le partage | oui, le PDF |
| [ma-facture-electronique.org, cas d'usage « Acomptes »](https://ma-facture-electronique.org/cas-dusage/acomptes/) | « en cas de pluralité de taux, il faut créer autant de lignes d'acompte que de taux, au prorata de chacun » ; un logiciel prêt sait « ventiler un acompte multi-taux au prorata » | oui, la page |
| Altoviz, [« Calcul des acomptes »](https://docs.altoviz.com/fr/reference/calculs/calcul-des-acomptes) | « Son montant est réparti sur les taux du récapitulatif de TVA du devis, au prorata du Total TTC de chaque taux » ; « un acompte de 30 % représente 30 % de chaque taux » | oui, la page |
| Pennylane, [« Comprendre l'impact TVA d'une facture d'acompte client »](https://help.pennylane.com/fr/articles/817999-comprendre-l-impact-tva-d-une-facture-d-acompte-client) | reprend la TVA de l'acompte « au prorata » du montant réconcilié sur chaque facture de situation | oui, la page |
| Sage Batigest, [question d'une utilisatrice](https://communityhub.sage.com/fr/sage-batigest-connect/f/discussion-generale/271048/gestion-de-la-tva-avec-acompte-et-facture-de-situation) | « La TVA est alors calculée au prorata des taux de TVA présents sur le devis, ce qui est correct » ; Batigest connaît aussi un acompte « imputé de façon unique » | oui, la page ; c'est une utilisatrice, pas l'éditeur |
| Compta-Online, [forum de 2008](https://www.compta-online.com/facture-acompte-avec-deux-taux-tva-t21710) | un membre : taxer l'acompte au taux le plus élevé puis régulariser, ou le prorata ; si la grosse part est au taux réduit, « d'abord acquitté à 19,6 % puis le surplus à 5,5 % » | oui ; un avis, pas une règle |
| Evoliz (aide), Sage (base de connaissances) | selon le moteur de recherche : Evoliz répartit « proportionnellement », Sage préremplit le taux le plus élevé puis régularise | **pas lu** : Evoliz répond 403, la page de Sage se charge depuis un hôte que le réseau refuse |

**Ce qu'on en tire.** Aucun texte officiel ne dit comment partager un acompte
entre deux taux. Le principe officiel est qu'un acompte paie des travaux
désignés, à leur taux. Faute de désignation, il paie le devis entier : c'est le
prorata, et c'est ce que font Altoviz, Pennylane, Batigest et ce que demande le
guide de la facture électronique.

**Sa méthode** revient à désigner d'office la part au taux le plus haut. Elle
est défendable si la facture d'acompte le dit, et à trois conditions :
- l'acompte ne dépasse pas la part à ce taux ; au delà, le reste va au taux
  suivant (c'est le règlement à deux taux de la variante D) ;
- la facture de solde prend le reste de chaque taux : la TVA de l'acompte et
  celle des règlements font, taux par taux, celle de la facture. Le papier de
  la facture de solde n'a pas à redire le taux de l'acompte, que la facture
  d'acompte porte : sa réponse du 27 décembre 2026, « ce que les impôts vont voir, c'est que l'acompte de 30% de la somme totale du devis a été payé à 513 €, et que à la fin, dans la TVA, s'il fait le calcul, il va voir que les 513 € plus la facture acquittée sur l'ensemble, toute la TVA a été payée » ;
- elle ne met jamais la TVA en retard : à chaque date, la TVA déclarée est
  au moins celle du prorata (le taux le plus haut passe en premier).

Ce qu'elle coûte : un client qui attend 5,5 % lit 20 % sur sa facture
d'acompte ; un client professionnel déduit plus tôt ; la comptable voit une
autre ventilation que celle du marché. Elle ne fait pas disparaître les deux
taux : le règlement qui passe d'une part à l'autre en garde deux.

## Ce que je recommandais avant son choix : à part, C, et D posée à sa comptable

Il a choisi la D le 27 décembre, pour les factures et pour les acomptes.

- **À part** : c'est sa demande, et le mot « Acomptes reçus » est celui du
  dossier comptable ; sa comptable retrouve la même rubrique.
- **C** (révisé après sa question du 27 décembre ; je recommandais A) : il
  pense en règlements, et C les montre tels qu'il les a reçus, chacun avec sa
  TVA, qu'il retrouve sur sa banque ; le total en tête en est la somme. La
  limite : sur une facture à deux taux, la TVA d'un règlement mêle ses deux
  taux, et ne se refait pas de tête ; la part de chaque taux, celle de la
  déclaration, reste dans « Par taux ». A dit cette part facture par facture ;
  B met deux séries de chiffres côte à côte. Confiance : 70 %.
- **D** : seulement si sa comptable l'accepte (la question 15 de
  `appli/soignee/questions-au-comptable.html` porte déjà « tout au taux le plus
  haut » ; sa variante exacte, dans la limite de la part et reprise au solde,
  y irait sur son accord). Elle deviendrait alors un réglage, le prorata
  restant le défaut (`CLAUDE.md` § 3 : une règle qui dépend de la situation
  devient un réglage).

## Ce que le code devra trancher (le lot suivant, sur son choix)

**Pour la D :**
- **Une règle pure, une seule** : un règlement ou un acompte se partage contre
  ce qui reste dû à chaque taux de la pièce, le taux le plus haut d'abord ; la
  dernière part d'un taux en ramène exactement la TVA. La proportion devient
  l'autre branche de la même règle (`partsDeLAcompte` et `partsDesReglements`,
  `src/lib/exigibilite-tva.ts`), jamais une seconde fonction à côté.
- **Le réglage, avec sa date** : « les règlements déjà reçus gardent leur
  TVA ». Un mois déjà déclaré ou rangé dans un dossier arrêté ne se réécrit pas
  (`arretQuiRange`). Un acompte garde ses parts figées le jour reçu ; un
  règlement reçu avant le changement garde la méthode d'alors. Une colonne
  d'entreprise, nullable, en deux temps (`.claude/rules/deployment-safety.md`).
- **La facture d'acompte nomme sa part** (rescrit BOI-RES-TVA-000213 : la
  désignation des travaux payés) : « part à 20 % du devis » sur ses lignes
  (`src/lib/facture-d-acompte.ts`), et la facture finale la reprend à ce taux.
- **Le relevé, le FEC, le dossier comptable et l'Excel** lisent les mêmes parts
  (`dossier-du-comptable.ts:223`, `paiements-facture.ts:622`) : rien à refaire
  à côté, une suite base le prouve.
- **Les montants en gras** dans `TableauCalculette`, pour les deux pages qui le
  montent.

**Pour l'affichage :**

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
modifier reste, parce que la loi le veut ainsi. Dans la planche, le cas de
l'acompte a changé (un devis à deux taux au lieu d'un), pour que la D des
acomptes ait quelque chose à montrer ; le calcul « d'abord le taux le plus
haut » de `lire-les-reglements.mjs` est devenu une fonction, servie aux
factures et aux acomptes.

## Les contrôles

- `npm run niveau` : niveau 1 (planche, documents).
- Parcours à 390 px (`scripts/planche-figee/parcourir.mjs`) : 9 états, le détail
  d'un règlement ouvert dans C et D, celui de l'acompte dans sa D, les deux
  lignes du réglage touchées, largeur 390, gestes sans mot ni réponse : 0,
  erreurs : aucune ; la D des acomptes, la D des factures et le réglage
  photographiés en entier et regardés.
- La planche refuse de se composer si la TVA des règlements ne retombe pas sur
  celle de la facture, si « Par taux » n'a pas la rangée d'un taux déplacé, ou
  si la D changeait ce qui est encaissé.
- `npm run verifier:memoire`, `scripts/test-todo-sans-titre-menteur.ts`, le garde
  des tirets sur les lignes ajoutées : voir la livraison.

## Ce qui reste ouvert, et qui le tranche

| Point | Qui |
|---|---|
| les acomptes : la D est posée sur « À part » | lui, s'il les veut mêlés aux factures |
| le réglage, ses mots et sa place | lui, sur la planche ; puis le code |
| sa méthode D, l'acompte d'abord au taux le plus haut | sa comptable, par la question 15, avant qu'il coche le réglage |
| la part d'un acompte à chaque taux (prorata ou un seul taux) | sa comptable, question 15 de `appli/soignee/questions-au-comptable.html` |
| ajouter au § 20 de `docs/QUESTIONS.md` la réponse sur les acomptes et la TVA | lui (`AGENTS.md` : je propose, il dit oui) |
