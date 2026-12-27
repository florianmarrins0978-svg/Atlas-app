# Reprendre son devis, lot 1 : la forme Cause, avec toutes ses phrases

*27 décembre 2026, branche `claude/pensive-noether-enq6ik`. Niveau 3 : la batterie (`npm run verifier:avant-livraison`) et `main` attendent son go ; sa réponse du jour : « Pas de batterie ».*

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| la photo lit chaque phrase que son devis écrit en plus (la verte sous les lignes, un slogan), où qu'elle soit | **fait** | `phrases` dans la consigne et la relecture, `src/server/ai/services/lire-allure-devis.ts` ; `test-lecture-allure-devis.ts` |
| chaque phrase se pose à sa place, dans sa couleur, à la taille de son cadre | **fait** | `texteDeLaPhoto`, `src/lib/logo-de-la-photo.ts` ; mesurée par `mesureDuTexte`, `src/server/pdf/document-commun.ts` |
| plusieurs textes, chacun gardé ou retiré, et retiré il garde sa ligne pour revenir | **fait** | `PlacesDuPapier.textes` (six au plus), `src/lib/places-du-papier.ts` ; une ligne et un interrupteur par texte, `PlacerClient.tsx` |
| la poignée du coin agrandit chaque texte, comme le logo | **fait** | la poignée sur le texte choisi, `PlacerClient.tsx` ; vue à l'écran (ci-dessous) |
| la phrase posée ne va plus dans « Notes / conditions » | **fait** | `pied` retiré de la consigne ; `conditions.textePied` n'est plus écrit par la photo ; `eprouver-photo-du-devis.mts` : « sa phrase n'est plus recopiée dans son bas de page » |
| un texte posé sous les lignes s'imprime sous le total, sur sa page, et garde sa place quand il est plus bas | **fait**, sa réponse « La phrase sous le total » | `sousLeTotal`, `src/lib/places-du-papier.ts` ; le pied, `src/server/pdf/document-commun.ts` ; `test-logo-a-sa-place-pdf.ts` (de 1 à 40 lignes) ; PDF regardés (ci-dessous) |
| « Placer mon logo » le montre sous le total, et un texte posé plus haut s'y range en base | **fait** | `PapierAPlacer.basDuPied`, `src/server/repositories/papier-a-placer.ts` ; `sousLeTotalDuTexte`, `PlacerClient.tsx` ; cas navigateur « posé sous les lignes plus haut que le total » ; `test-placer-sur-le-vrai-devis-db` mesure le pied par pdf.js |
| une photo sans fond éteint le sien, qui garde sa place pour revenir, qu'il prenne le logo ou garde le sien | **fait**, sa réponse « 2 oui » (lue comme la règle de sa planche) | `avecLeFondDeLaPhoto`, `src/lib/logo-de-la-photo.ts`, posé dans le brouillon par `reprendreAllureLue` ; `eprouver-photo-du-devis.mts` : « son logo gardé, son fond est éteint, à sa place, prêt à revenir » |
| *« la mettre où il voudra »* | **à moitié, et dit** : en haut de la page et sous le total ; pas sur les lignes ni sur le total | `bornerTexte` et `sousLeTotal`, `src/lib/places-du-papier.ts` ; `TODO.md`, « À lui » |
| la consigne jouée sur un vrai modèle | **pas vérifiable ICI** : crédit OpenAI de la session épuisé (429, `credit_balance_exhausted`) | `scripts/eprouver-phrases-de-la-photo.mts`, à jouer sur son espace |
| la forme en tableau, les colonnes qui se retirent, la référence par ligne, la case TVA par taux | **lot 2**, pas commencé | `TODO.md` |

## Ce que la correction a supprimé

- la lecture du `pied` (consigne et relecture), et l'écriture de la phrase dans `conditions.textePied` : c'est elle qui recopiait la phrase dans ses notes ;
- `PlacesDuPapier.texte` (un seul texte) : remplacé par `textes`, la clé d'avant ne se lit plus qu'en premier texte (`lireTextes`), pour les factures émises qui la portent ;
- le `HAUT_DU_PIED` local de `PlacerClient.tsx` : `HAUT_DU_PIED_DE_PAGE` de la règle ;
- `useFichierPret`, `useTexteALEcran`, `texteDeLEnTete` : leurs formes à plusieurs (`useFichiersPrets`, `useTextesALEcran`, `texteAPoser`) les remplacent, aucune copie ne reste (`git grep` : 0) ;
- l'aimant du milieu de la hauteur dans `aimanterTexte` : le milieu de la page est devenu la frontière entre l'en-tête et le bas ;
- la comparaison de mots écrite pour l'occasion (`memeMots`) : `normaliserEnMots` (`src/lib/recherche-client.ts`) la remplace ;
- après ses réponses : le plancher de la première page (`Contexte.plancher`, ses trois mises à jour, son relèvement), `hautDesTextesDuBas` et sa suite, `premierePage` et les paramètres `page` et `numeroPage` de `poserLeTexte`, la coupe du corps de « Placer mon logo » au-dessus des textes du bas : la phrase ne s'arrête plus en page 1, elle suit le total ; le PDF relit `PLANCHER` aux huit mêmes endroits que `main` (`grep -n '\bPLANCHER\b' src/server/pdf/document-commun.ts`) ;
- la règle « le fond que la photo ne montre pas reste le sien » pour une page qui dit n'en avoir aucun : remplacée par sa règle, le sien éteint ; la première écriture, dans « Prendre ce logo », est partie au profit du brouillon de la lecture (l'écran de l'allure et l'action reviennent à `main`) ;
- la recopie à la main de `chaine` pour le texte d'une phrase (`lire-allure-devis.ts`).

## Ce qui a été fait autrement, et pourquoi

- **Ses textes restent, la photo ajoute** au lieu de remplacer : « Valider » applique tout le brouillon, il aurait perdu son slogan.
- **Une phrase qui tombe entre l'en-tête et le milieu de la page remonte dans l'en-tête, et l'écran le dit** : ses devis écrivent là le client et les lignes. Elle n'est pas refusée, il la glisse où il veut.
- **Une phrase que son bas de page imprime déjà ne se pose pas** : une photo d'avant ce lot y a rangé sa phrase, elle sortirait deux fois.
- **« Sous le total », lu ainsi** : plus bas que le total, le texte garde la place qu'il lui a donnée (*« l'utilisateur peux la déplacer et la mettre où il voudra »*) ; plus haut, les textes du bas descendent ensemble sous lui, sans se recouvrir. Sans la place au-dessus du numéro de page, le total et eux passent à la page suivante.
- **« 2 oui », lu comme la règle de sa planche** (confiance 65 à 70 %) : seule une page que la lecture dit sans fond (`present: false`) éteint le sien ; un fond d'un autre dessin, ou une réponse muette, le laisse. Comme ses phrases, cela entre dans le brouillon, qu'il prenne le logo ou garde le sien, et « Valider » le décide. Éteint, il garde sa place et son image : l'interrupteur « En fond de page » le rallume tel qu'il était. L'écran dit « la page sans fond » seulement quand il en avait un allumé.
- **« Sous le total » est sous le pied qui le suit** (modalités, mentions, cadre de signature) : posée entre le total et eux, la phrase passerait dessus. Le nom le dit : `basDuPied`.

## La demande

> Mais il y a également une phrase en vert sous les lignes du devis. Et je pense que cette phrase-là, il faut la reprendre aussi.

> si un autre devis arrive avec une phrase en couleur à un autre endroit, il faut qu'il puisse la capter et la remettre. Avec la possibilité de la supprimer ou non.

> Et le logo et la phrase faut pouvoir l'agrandir comme c'est déjà le cas avec notre devis

> Faut pouvoir les supprimer les colonne si on veux ensuite oui tu peux coder ça

Ses réponses du 27 décembre 2026, aux deux questions du lot (la phrase d'un devis de plusieurs pages ; le fond d'une page qui n'en a pas) et à la batterie :

> La phrase sous le total mais de toute façon l'utilisateur peux la déplacer et la mettre où il voudra
> 2 oui
> Pas de batterie

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot | `git diff --name-only $(git merge-base origin/main HEAD)` | 32 (26 avant ses réponses) |
| écrans atteints | `npm run niveau` | 88 |
| restes du plancher de la première page | `git grep -n -E 'hautDesTextesDuBas\|ctx\.plancher\|premierePage' -- src scripts \| wc -l` | 0 |
| lecteurs du papier à placer | `git grep -ln 'papier-a-placer\|composerLePapierAPlacer\|PapierAPlacer' -- src` | 4 : `PlacerClient.tsx`, `devis.ts`, `factures.ts`, `papier-a-placer.ts` ; et la route `src/app/api/reglages/papier-a-placer/route.ts` |
| lecteurs du fond lu sur la photo | `git grep -ln 'fondDeLaPage\|FondDeLaPhoto\|avecLeFondDeLaPhoto' -- src \| wc -l` | 4 : la lecture, l'action, l'écran de l'allure, la règle (`logo-de-la-photo.ts`) |
| papiers qui portent ses places | `git grep -n -E 'places: (sansPrix \? null : )?(options\|habillage)\.places' -- src/server/pdf \| wc -l` | 5 : devis, facture, facture d'acompte, avoir, contrat |
| lecteurs de l'ancienne clé `texte` dans `src/` | `git grep -n -E 'places\??\.texte\b' -- src` | 0 |
| anciens noms restés | `git grep -n -E 'useFichierPret\b\|useTexteALEcran\|texteDeLEnTete\b' -- src scripts` | 0 |
| `PLANCHER` encore lu dans le PDF | `grep -n '\bPLANCHER\b' src/server/pdf/document-commun.ts \| wc -l` | 8, comme `main` (`git show origin/main:src/server/pdf/document-commun.ts \| grep -c '\bPLANCHER\b'` : 8) |
| suites qui appellent le code touché | `{ git grep -l -E 'composerDevisPdf\|composerFacturePdf\|composerDocument\|papier-a-placer\|composerLePapierAPlacer\|papierPourPlacerLeLogo' -- scripts; git grep -l -E 'places-du-papier\|logo-de-la-photo\|texte-encadre\|lire-allure-devis\|document-commun\|reglages-du-papier' -- scripts; } \| grep -v "^scripts/_" \| sort -u` | 52 : 45 suites, 2 suites navigateur, 5 scripts (`capture-*`, `eprouver-photo-du-devis`, `eprouver-phrases-de-la-photo`) |
| suites navigateur des écrans touchés | `npm run test:e2e -- --seulement "placer-mon-logo,allure-de-mes-devis,apercu-colle,devis-facture-a-l-encre"` | 4 |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| `textes` au lieu de `texte` (`places-du-papier.ts`) | `git grep -n -E 'places\??\.texte\b' -- src` : 0 | `npm run niveau` : 88 écrans | `npx tsx scripts/test-places-du-papier.ts` 89 cas, `test-places-du-papier-db`, `test-reglages-du-papier`, `test-allure-de-la-facture-db` : verts ; `npm run test:e2e -- --seulement "placer-mon-logo"` 34 sur 34, deux fois |
| le plancher de la première page (`ctx.plancher`) | `grep -n '\bPLANCHER\b' src/server/pdf/document-commun.ts \| wc -l` : 8, voulus | `git grep -l -E 'composerDevisPdf\|composerFacturePdf\|composerDocument' -- src \| wc -l` : 12 fichiers ; `-- scripts` : 34 suites | les 44 suites des appelants (`npx tsx scripts/<suite>.ts`, une à une, base montée) : 44 vertes, dont `test-mise-en-page-devis`, `test-facture-pdf`, `test-libelle-sans-limite-pdf`, `test-pdf-un-seul-trait-avant-le-pied` |
| la lecture rend `phrases` (`lire-allure-devis.ts`) | `git grep -n 'pied' scripts/eprouver-photo-du-devis.mts` : le banc attendait l'ancien bas de page, réécrit | `git grep -ln 'reprendreAllureLue\|lireAllureDevis' -- src` : l'action de la photo et le service | `npx tsx scripts/test-lecture-allure-devis.ts` et `test-allure-photo-db` : 0 échec ; `npx tsx scripts/eprouver-photo-du-devis.mts` : 38 sur 38 ; vrai modèle : **pas vérifié** (429) |
| l'aperçu montre les textes du bas (`pieces.tsx`, `Feuille`) | `git grep -n 'allure-feuille-texte' -- src` : la seule `Feuille` | `git grep -ln 'documents/pieces"\|from "\.\./pieces"\|from "\./pieces"' -- src/app` : 6 écrans de Réglages, documents | `npm run test:e2e -- --seulement "allure-de-mes-devis,apercu-colle,devis-facture-a-l-encre"` : 17, 5 et vert |
| les crochets à plusieurs textes (`texte-encadre.tsx`) | `git grep -n -E 'useFichierPret\b\|useTexteALEcran' -- src` : 0 | `git grep -ln 'texte-encadre"' -- src` : 3 | `npm run test:e2e -- --seulement "placer-mon-logo,allure-de-mes-devis"` : verts |
| la phrase sous le total (`sousLeTotal`, le pied de `document-commun.ts`) | `git grep -n -E 'hautDesTextesDuBas\|ctx\.plancher\|premierePage' -- src scripts` : 0 | `git grep -l -E 'composerDevisPdf\|composerFacturePdf\|composerDocument' -- src \| wc -l` : 12 | `npx tsx scripts/test-logo-a-sa-place-pdf.ts` vert, rouge quand le débord ou le décalage est retiré ; `npx tsx scripts/test-places-du-papier.ts` 90 cas ; les 44 suites des appelants rejouées après : 44 vertes |
| le total de l'aperçu (`PapierAPlacer.basDuTotal`, la route, `PlacerClient.tsx`) | `git grep -n 'hautDuBas' -- src` : 0 | `git grep -ln 'PapierAPlacer\|composerLePapierAPlacer' -- src` : 4 | `npm run test:e2e -- --seulement "placer-mon-logo"` 35 sur 35 ; le cas neuf rouge quand le doigt pose sans ranger (`t` 439,8 au lieu de 770,6) |
| la page sans fond (`avecLeFondDeLaPhoto`, posée par la lecture) | `git diff origin/main -- src/app/reglages/documents/allure/AllureClient.tsx scripts/test-logo-de-la-photo-db.ts \| wc -l` : 0, le chemin du logo revenu à `main` | `git grep -ln 'reprendreAllureLue' -- src scripts` : l'action de la photo et ses suites | `test-logo-de-la-photo` 31, `test-lecture-allure-devis` et `test-allure-photo-db` 0 échec, chacun rouge sur sa règle retirée ; `npx tsx scripts/eprouver-photo-du-devis.mts` 42 sur 42 |
| les autres papiers qui portent ses places (acompte, avoir, contrat) | `git grep -n -E 'places: (sansPrix \? null : )?(options\|habillage)\.places' -- src/server/pdf \| wc -l` : 5 | `git grep -ln 'composerFactureDAcomptePdf\|genererPdfAvoir\|composerContratPdf' -- src` : leurs dépôts | `test-logo-a-sa-place-pdf` : cas de l'acompte et du contrat, rouge sans le décalage ; l'avoir rendu et regardé |
| les fiches du mode d'emploi (`entreprise.ts`, `reglages.ts`) | `grep -n 'Allumez « Un texte »' docs/assistant-questions-reponses.md` : 0 après régénération | `git grep -ln 'fiches-mode-emploi' -- src` : 1 (le mode d'emploi de l'assistant) | `npx tsx scripts/test-mode-emploi.ts` 39 sur 39 ; `npx tsx scripts/engendrer-questions-reponses.ts` : 589 questions |

**Après ses réponses** : la capture du cas navigateur montre la phrase sous « Bon pour accord », sous le pied de l'aperçu ; l'écran de l'allure dit « Repris : votre couleur d'accent, vos mentions, la page sans fond » ; un devis court, une facture d'acompte, un avoir et un contrat dont la phrase est posée au milieu de la page l'impriment sous leur pied ; une facture de 70 lignes l'imprime page 4, avec son total (`pdftoppm`, regardés). Sur cette page, le pied finit plus haut que la place qu'il lui a donnée : elle garde sa place.

**Les écrans pas regardés** : les 86 autres que `npm run niveau` atteint par les règles pures. Aucun ne dessine de texte du bas (`git grep -ln 'sousLeTotal\|basDuPied\|allure-feuille-texte' -- src/app` : `PlacerClient.tsx` et `pieces.tsx`, ceux de « Placer mon logo » et de « L'allure », regardés) ; leurs PDF passent par le même pied, rendu sur les cinq papiers.

**Les écrans regardés** (serveur de l'atelier, compte de démonstration) : « Placer mon logo » montre la phrase verte sous les lignes, sa poignée, sa ligne avec « Arquer » et son interrupteur ; « L'allure » montre l'écran de la photo et ce qui a été repris (« votre phrase », la phrase refusée dite). Le PDF, avant ses réponses : un devis court portait la phrase à sa hauteur, sous le pied ; une facture longue arrêtait ses lignes de la page 1 au-dessus d'elle (règle retirée depuis : la phrase suit le total). Le badge « 1 Issue » des captures est l'avertissement du serveur de développement sur `eval()` (politique de sécurité de la page), propre au mode développement, sans lien avec ce lot.

## La revue indépendante

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| le document de retour (`ls docs/lot-forme-cause-toutes-les-phrases.md`, `node scripts/verifier-memoire.mjs`) | absent, trois renvois morts | écrit : ce fichier ; sa forme relue par `manquesDuDocument` (`scripts/_document-de-retour.mjs`) |
| le banc au doigt (`grep -n 'pied' scripts/eprouver-photo-du-devis.mts`) | il envoyait encore `pied` et attendait l'ancien bas de page | réécrit pour `phrases`, avec le retrait par l'interrupteur et la facture ; `npx tsx scripts/eprouver-photo-du-devis.mts` : 38 sur 38 |
| une phrase lue entre 28 et 50 % de la hauteur (`sed -n 1018,1033p src/lib/places-du-papier.ts`) | remontée dans l'en-tête sans le dire | `texteDeLaPhoto` rend `deplacee` (`src/lib/logo-de-la-photo.ts:380`), l'écran le dit ; cas pur et cas en base ; rouge quand `deplacee` est forcé à faux |
| la phrase du bas sur un devis de deux pages (`sed -n 1670,1684p src/server/pdf/document-commun.ts`) | posée en bas de la page 1, les lignes continuent page 2 ; sur un devis court, loin sous le total | **à lui**, c'est l'apparence (`TODO.md`) ; vu sur les deux PDF rendus. Le devis court garde la place de sa photo, qu'il glisse s'il veut |
| un doublon de comparaison de mots (`sed -n 387,404p src/lib/logo-de-la-photo.ts`, `sed -n 50,67p src/lib/recherche-client.ts`) | `memeMots` à côté de `normaliserEnMots` ; « confiance. » revenait | remplacé par `normaliserEnMots` (`src/lib/logo-de-la-photo.ts:405`) ; rouge quand la comparaison redevient simple |
| la consigne jouée (`grep -n 'pas encore mesurée' src/server/ai/services/lire-allure-devis.ts`) | jamais sur un vrai modèle | `scripts/eprouver-phrases-de-la-photo.mts` écrit et lancé ici : trois 429, `credit_balance_exhausted`. À jouer chez lui |
| les suites des appelants (`git grep -l -E 'composerDevisPdf\|composerFacturePdf\|composerDocument' -- scripts \| wc -l`) | 34 suites PDF et les suites de la règle non listées | la liste tirée par la commande de « Les inventaires » (50) ; les 44 suites jouées une à une par `npx tsx scripts/<suite>.ts` contre la base montée : 44 vertes |
| les écrans atteints (`npm run niveau`) | aucun regardé | Placer et L'allure ouverts sur le serveur de l'atelier, deux PDF rendus par `pdftoppm` : regardés (ci-dessus) |
| la fiche de la photo (`sed -n 997,1015p src/lib/fiches-mode-emploi/reglages.ts`) | elle ne disait pas que la photo reprend ses phrases | réserve et mots clés corrigés (`src/lib/fiches-mode-emploi/reglages.ts:998`) ; `test-mode-emploi` 39 sur 39 |
| la liste engendrée (`grep -n 'Allumez « Un texte »' docs/assistant-questions-reponses.md`) | elle enseignait « Un texte » | `npx tsx scripts/engendrer-questions-reponses.ts` : la même commande rend 0 |
| les renvois (`git grep -n 'useFichierPret\b\|useTexteALEcran' -- '*.md'`) | quatre renvois vers les anciens crochets | corrigés dans `ARCHITECTURE.md` et `HANDOVER.md` ; la même commande ne rend plus que l'historique (`CHANGELOG.md`, `docs/lot-page-du-logo.md`) |
| `TODO.md` et `HANDOVER.md` (`sed -n 484,494p TODO.md`, `sed -n 312,318p HANDOVER.md`) | des lignes d'avant (« la photo reprend le bas de page ») | mises à jour ; entrée « Avant d'y toucher » en tête de `HANDOVER.md` ; `npx tsx scripts/test-todo-sans-titre-menteur.ts` vert |
| ce qu'elle n'a pas pu vérifier | la phrase déjà recopiée par une ancienne photo dans son bas de page ; un vrai modèle ; le garde-fou de `main` | la première est corrigée (`dejaImprimees`, `src/lib/logo-de-la-photo.ts:405`, cas pur et en base) ; le vrai modèle reste à jouer chez lui ; le garde-fou se joue à la poussée sur `main` |

**La seconde revue, après ses réponses** (`revue-des-oublis`, même agent en lecture seule) :

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| sa demande phrase par phrase (`sed -n 1029,1043p src/lib/places-du-papier.ts`) | *« où il voudra »* tenu à moitié : ni sur les lignes, ni sur le total | **écartée, et à lui** : sous les lignes, ce qui n'est pas sous le pied est sur ses lignes ou son total ; les y poser se dessine d'abord (`TODO.md`, « À lui ») |
| le bas mesuré (`grep -n -E '// ─── ' src/server/pdf/document-commun.ts`) | le code mesure le pied, pas le total ; le nom `basDuTotal` le cachait | renommé `basDuPied` (`src/server/repositories/papier-a-placer.ts`, `PlacerClient.tsx`, la route), le pourquoi écrit dans `sousLeTotal` (`src/lib/places-du-papier.ts`) |
| retirer contre supprimer (`sed -n 557,571p src/lib/places-du-papier.ts`) | un texte éteint avec des mots compte parmi les six, sans geste pour le supprimer | **à lui** : la planche validée retire ; une suppression avec son retour se dessine d'abord (`TODO.md`) |
| les colonnes (`git diff $(git merge-base origin/main HEAD) -- src \| grep -i '^[+-].*colonne'`) | sa phrase des colonnes citée comme l'accord du lot sans dire qu'elles n'y sont pas | dit dans `CHANGELOG.md` et le verdict : lot 2 |
| « 2 oui » (`sed -n 216,250p src/app/reglages/documents/allure/AllureClient.tsx`) | tenu seulement sur « Prendre ce logo » | **corrigé à la racine** : `avecLeFondDeLaPhoto` dans le brouillon de la lecture (`lire-allure-devis.ts`), sans logo lu, l'écran et l'action revenus à `main` ; `test-allure-photo-db` rouge sans lui |
| les appelants (`git grep -ln -E '\btextes:\s*\[' -- scripts`) | acompte, avoir, contrat jamais joués avec un texte ; `test-placer-sur-le-vrai-devis-db` hors liste, `basDuPied` jamais éprouvé en base | cas de l'acompte et du contrat (`test-logo-a-sa-place-pdf.ts`), avoir rendu et regardé ; `test-placer-sur-le-vrai-devis-db` mesure la légende du cadre par pdf.js, rouge quand le bas reste en coordonnées du PDF (409 contre 430) |
| les écrans (`npm run niveau`) | 86 écrans ni regardés ni écartés | écrits ci-dessus ; lu : `git grep -ln 'sousLeTotal\|basDuPied\|allure-feuille-texte' -- src/app` rend `PlacerClient.tsx` et `pieces.tsx` seuls |
| le document (`grep -n 'arrête ses lignes' docs/lot-forme-cause-toutes-les-phrases.md`) | une phrase décrivant la règle retirée | réécrite au passé ; lu : `git grep -n -E 'hautDesTextesDuBas\|ctx\.plancher' -- src` rend 0 |
| le nombre de fichiers (`npm run niveau \| grep 'fichier(s)'`) | 47 écrit, 48 rendu | retiré de l'inventaire : ce nombre bouge à chaque fichier touché ; la commande `git diff --name-only` reste |
| la mémoire (`sed -n 213p HANDOVER.md`, `PROJECT_STATE.md`) | un renvoi au bas de page ; pas d'entrée d'état | corrigés : `HANDOVER.md:213`, entrée en tête de `PROJECT_STATE.md` |
| le commentaire de `poserLeTexte` (`sed -n 1004p src/server/pdf/document-commun.ts`) | « sur la page 1 » | corrigé : la page courante ; lu : `src/server/pdf/document-commun.ts:2434` le pose sur la page du pied |
| un doublon (`sed -n 305,309p src/server/ai/services/lire-allure-devis.ts`) | le texte d'une phrase nettoyé à la main à côté de `chaine` | `chaine(p.texte)` |
| ce qu'elle n'a pas pu vérifier | le vrai modèle ; sa vraie phrase verte (la photo est chez lui) ; un brouillon fantôme d'un texte éteint et vide d'avant | le vrai modèle et sa photo restent à jouer chez lui ; le brouillon : lu, l'écran n'écrit qu'après un toucher (`touche.current`, `PlacerClient.tsx`), et un texte vide éteint se montrait déjà sur `main` |

Trouvé hors de la revue : le cas navigateur « glissé au bas de la page » était rouge (`t` 147). Le doigt visait 85 % de la page, hors de la fenêtre une fois l'écran descendu. La suite fait venir la page sous le doigt et vérifie que le point est dans la fenêtre ; verte deux fois de suite.

## La mesure

- trouvé par la revue : 25
- trouvé par le patron après livraison : 0

Première revue, 12 : 11 corrigées, 1 remise à lui (la place de la phrase sur plusieurs pages, tranchée par sa réponse). Seconde revue, 13 : 11 corrigées, 2 remises à lui (*« où il voudra »* sur les lignes ; la vraie suppression), chacune à dessiner d'abord.

## Les contrôles

| Contrôle | Résultat |
|---|---|
| `npx tsc --noEmit` | propre |
| suites du lot | `test-places-du-papier` 90 cas ; `test-logo-de-la-photo` 31 ; `test-lecture-allure-devis` 0 échec ; `test-allure-photo-db` et `test-logo-de-la-photo-db` 0 échec ; `test-logo-a-sa-place-pdf` vert ; `test-placer-sur-le-vrai-devis-db` vert |
| suites des appelants | 45 sur 45, rejouées sur l'état final (la liste tirée par la commande des inventaires) |
| suites navigateur | 4 sur 4, 81 cas, rejouées sur l'état final ; `placer-mon-logo` 35 sur 35 |
| au doigt | `eprouver-photo-du-devis.mts` 42 sur 42 |
| gardes | doublons, couches, code mort, pansement, chartes, flèches, nom Cause, retour, chiffre dans la case, une recherche, tirets, polices, `TODO.md` : verts ; `garde-tirets` et `garde-doublons` sur chaque fichier : rien |
| état dégradé | chaque correction de la revue retirée tour à tour : son cas rougit |
| batterie | **pas jouée** : « Pas de batterie » (sa réponse du 27 décembre 2026) |

## Ce qui reste ouvert

| Point | Qui le tranche |
|---|---|
| la batterie `npm run verifier:avant-livraison`, puis `main` | lui, par son go |
| « 2 oui » lu comme sa planche (une page sans fond éteint le sien) : s'il voulait dire autre chose | lui |
| une phrase posée par-dessus ses lignes ; la vraie suppression d'un texte : à dessiner d'abord | lui |
| la consigne `phrases` par un vrai modèle : `npx tsx scripts/eprouver-phrases-de-la-photo.mts` | une session lancée sur son espace |
| lot 2 : le tableau en cases, la référence par ligne, la case TVA par taux | la session suivante |
