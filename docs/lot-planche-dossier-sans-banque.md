# Le dossier se remplit sans banque : la planche (20 décembre 2026)

## La demande

> Ok fais ça, et ce que j'avais demander d'avoir accès en temps réel au dossier
> comptable autant elle que moi n'ai toujours pas d'actualité car les facture
> qui sont rentrer au relever de tva je peux les voir nul par sur le dossier
> comptable ( ma banque n'ai pas relier ) a part si je le ferme

> Même si j'ai pas de banque relier le dossier comptable doit pouvoir ce
> remplir manuellement

> Fait ce qu'il faut faire mais ne joue pas de batterie

## Ce qui est livré

Une planche, rien dans `src/` : `appli/soignee/dossier-sans-banque.html`, avec
son lien en tête de `appli/essais.html`. Le fond, la décision et ce qui se
codera ensuite : `docs/dossier-sans-banque.md`.

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| Posée sur ses vrais écrans | oui | `appli/scripts/dossier-sans-banque/figer.mts` : un compte d'essai sans banque (trois factures, un chèque et un virement notés, trois tickets saisis dans Ma TVA), sa comptable entrée par sa porte (invitation, code, session) ; le dessin du dossier avec banque vient de `appli/scripts/comptable-acces/figer.mts` |
| « Aujourd'hui » | l'écran tel qu'il est : « Aucune banque reliée », aucune vente, aucun achat, pas de « Voir le dossier » | figé le 20 décembre |
| « Proposé » | le même écran, au dessin qu'il a avec une banque, aux mêmes places : le point « Tout est justifié », les deux cases, Mois Trimestre Année, décembre avec ses catégories, et « Voir le dossier » sous « Arrêter mon dossier ici » | `composer.mjs`, partie 1 |
| « Chez elle » | « Achats et frais : 3 pièces. », et la rangée liste les trois tickets ; Ventes ouvre ses trois factures (déjà là aujourd'hui) | `composer.mjs`, partie 2 |
| « Achat, A » et « Achat, B » | la feuille d'un achat écrit à la main, remplie d'un ticket de l'atelier : A ajoute la bascule « Payé en espèces » sous « Total payé » ; B ajoute « Payé par » (Carte, Espèces, Chèque, Virement) | `composer.mjs`, partie 3 |
| Chaque geste répond | 79 gestes touchés, 0 muet, aucune erreur de console ; 68 éléments sous le voile d'une feuille, hors de portée de son doigt aussi | parcours Playwright à 390 px, état par état, y compris ceux qu'on n'atteint qu'en touchant une rangée |

## Ce que le lot a supprimé

Rien dans l'appli : aucune ligne de `src/` ne change. Le calage de la feuille
sous la tête de la planche est d'abord monté dans le composeur commun, la copie
de l'autoliquidation retirée ; je l'ai redescendu (voir plus bas), et rien n'a
été supprimé.

## Ce qui a été fait autrement, et pourquoi

- **Le calage de la feuille reste dans la planche.** Le monter dans
  `scripts/planche-figee/composer.mjs` fait passer le lot au niveau 2, qui joue
  toutes les suites base : une batterie, qu'il a exclue. Il reste donc copié
  dans quatre planches, marqué `pansement assumé` et inscrit dans `TODO.md`
  (« LE DOSSIER COMPTABLE SE REMPLIT SANS BANQUE », dernière ligne) pour le
  prochain lot de niveau 2.
- **Ses factures d'avant payées pendant le dossier** ne sont pas sur la planche
  « Chez elle » : le compte d'essai n'en a pas (son dossier commence le
  1ᵉʳ janvier). Le changement ne touche que leur texte (« payée le … ») : il se
  verra au codage.
- **Le « 1 Issue » du serveur de développement** vu sur une capture de son
  écran à elle ne s'est pas reproduit : console propre sur trois rechargements.
  Le plus probable est la première compilation de la route. Confiance moyenne ;
  ce qui la changerait : une erreur dans la console au prochain passage.

## Les contrôles

| Contrôle | Résultat |
|---|---|
| `npm run niveau` sur le lot, parti de `origin/main` | niveau 1, « rien qui s'exécute » |
| `test-aucun-tiret`, `test-aucune-fleche`, `test-nom-cause`, `test-chartes-lisibles`, `test-une-seule-recherche`, `test-pas-de-pansement`, `test-pas-de-doublon`, `test-pas-de-code-mort` | verts |
| Parcours de chaque geste | 79 gestes, 0 muet, 0 erreur |
| Batterie, suites base, suites navigateur | **pas jouées** : sa consigne ; aucune ligne de `src/` ne change |

## Le 21 décembre : ses retouches

> 2 oui tu peux remplacer par ça

> Les boutons, je les trouve pas très jolis. Et je veux pas que quand on
> clique, ça se sélectionne en noir.

> B mais je veux les bouton en vert pas les tuiles
> 2 non, garde le même aspect qui existe déjà

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| Le point sans banque | « 3 achats, 2 règlements », fond neutre, plus de coche verte ni de « Tout est justifié » ; la ligne de décembre n'a plus d'état (elle aurait répété le point) | `composer.mjs`, partie 1 ; regardé à l'écran |
| La sélection en noir | la nature choisie (« Quoi ») se remplit du vert plein de l'appli ; le noir venait de l'écran d'aujourd'hui (`FeuilleAchat.tsx`, la nature choisie), il changera au codage, avec le taux d'une autoliquidation qui fait pareil | `composer.mjs`, partie 3 |
| Les boutons de « Payé par » (B) | d'abord les quatre tuiles de la facture (`TuilesDuMoyen`) ; sa réponse, « B mais je veux les bouton en vert pas les tuiles » : quatre boutons clonés de « Quoi », deux par deux, Chèque, Virement, Espèces, Carte, verts une fois choisis. `appli/scripts/dossier-sans-banque/tuiles.tsx` et le geste des tuiles sont supprimés | regardé à l'écran : deux rangées de deux, « Carte » en vert |
| Chaque geste répond | 79 gestes, 0 muet, aucune erreur | même parcours qu'au 20 décembre |
| Ailleurs sur ses écrans | la case choisie de « Mes relevés » (Pour mon comptable) se marque d'un contour noir (`DossierEnCours.tsx:196`) ; sa réponse, « 2 non, garde le même aspect qui existe déjà » : **elle reste telle quelle**. Les fonds noirs de `ZoomDuDocument`, `OuLeClientLiraLaNote`, `BandeImport` et le message `passe` de `DossierEnCours` sont des bandeaux de message, pas des sélections | sa réponse du 21 décembre |

## Ce qui reste ouvert, et qui le tranche

| Quoi | Qui |
|---|---|
| Le code (B ; la pièce seule source de l'achat, la banque ne fait que le payer ; son écran sans banque ; la rangée Achats chez elle) | la session ; niveau 3, batterie sur son « oui » |
| Le calage de la feuille remonté dans le composeur commun | le prochain lot de niveau 2 |
