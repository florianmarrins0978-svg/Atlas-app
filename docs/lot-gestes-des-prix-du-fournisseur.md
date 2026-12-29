# Les prix d'un fournisseur : changer, choisir, augmenter, importer, scanner une étiquette

*Le 27 décembre 2026, sur la branche `claude/blissful-galileo-6y17q0`, après le lot de l'étiquette (`docs/lot-etiquette-du-fournisseur.md`). Pas sur `main` : la batterie attend ton « oui ».*

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| Toucher une ligne pour changer son prix | **fait** : sa feuille s'ouvre sur son prix, l'ancien se lit barré, fermer n'écrit rien | `changerPrixAchat` (`src/server/repositories/fournisseurs-partenaires.ts`), `scripts/test-gestes-des-prix-e2e.ts` étape 2 |
| Retirer une ligne, ou plusieurs | **fait** : « Retirer » sur la ligne, et « Choisir » pour plusieurs ; un seul « Annuler » les rend toutes | `retirerEnsemble` (`src/components/atlas/useRetraits.ts`), étape 3 |
| Une hausse sur tous les prix, 5, 10, 15 % ou tapée | **fait**, au centime le plus proche, comme le devis repris ; elle vise les prix montrés | `augmenterLesPrix`, `lireUneHausse`, `apercuDeLaHausse` ; étapes 4 et 5 |
| « Importer un fichier » : photo, photothèque, PDF (et Excel) | **fait**, sous « Ajouter ce prix » ; le document est gardé sous « Devis », comme s'il y avait été déposé | étape 1 |
| Scanner une étiquette en pépinière, son prix tapé (choix A) | **codé** ; la lecture vraie n'est **pas vérifiable ICI** (le compte OpenAI de la session est à sec), à jouer sur ton espace | `lireEtiquette`, `lireReponseEtiquette` ; `scripts/test-gestes-des-prix-db.ts` avec un lecteur de suite ; étape 6 sans lecteur |
| Ni photo ni devis gardés pour une étiquette | **fait** | `test-gestes-des-prix-db.ts` : aucune ligne écrite à la lecture, aucun devis né de l'ajout |
| Des tests en base réelle, plusieurs situations | **fait** : 25 cas sous `atlas_app`, dont cinq courses à deux gestes, et 14 autres suites en base qui appellent les mêmes actions, toutes vertes | `scripts/test-gestes-des-prix-db.ts` |
| Une date dite une fois | **corrigé**, vu à l'écran : un document déposé sans nom s'appelle « Devis du 27/12/2026 », et ses prix disaient « Lu sur le devis « Devis du 27/12/2026 » du 27/12/2026 » (sa ligne sous « Devis » aussi). Le défaut était sur `main` ; l'import depuis Prix le mettait sous chaque prix | `jourHorsDuNom`, `recuEnMots` (`src/lib/devis-fournisseur-lu.ts`) ; `scripts/test-devis-fournisseur-lu.ts`, rouge sur l'ancienne règle |
| L'« Annuler » de la hausse se voit sans défiler | **corrigé**, vu à l'écran : posé sous la liste, il sortait de l'écran dès quatre prix ; il se lit sous « Augmenter les prix » | « Les écrans regardés » |
| Pas de doublon, pas de rustine, la racine | six copies fondues (dont deux d'avant ce lot), un verrou corrigé à sa racine, sept copies anciennes relevées avec leur raison | « Ce que la correction a supprimé », `docs/doublons-et-rustines.md` |

## Ce que la correction a supprimé

- La lecture d'un prix tapé, refaite dans trois actions (`ajouterPrixAction`, `changerPrixAction`, `ajouterLEtiquetteAction`) : une seule, `lireUnPrix` (`src/lib/feuilles-du-taux.ts`), que la feuille lit aussi.
- Le refus de la hausse écrit dans l'action à côté de celui de la feuille, « 100 » en dur : l'action lit `lireUneHausse`. **Et la phrase de ce refus n'a plus qu'une écriture** (`HAUSSE_REFUSEE`, à côté de la règle dans `src/lib/hausse-du-devis.ts`) : le devis repris l'écrivait deux fois, à l'écran et à son serveur (« Entre 0,1 et 100 %. »), et ce lot en avait écrit une troisième, autre (la revue). Le devis garde sa phrase ; la fiche la prend.
- Le nom d'un prix nettoyé trois fois (le prix tapé, la ligne d'un devis pris, la ligne d'un tableur), et une quatrième fois pour l'étiquette : `nomDuPrix` (`src/lib/prix-achat.ts`).
- Trois « Cause lit le devis » recopiés dans la fiche (dont un plus ancien, sous la liste) : `CauseLit`.
- Quatre « Annuler » sous une feuille (`FeuilleDuTaux`, `FeuilleMainDoeuvre`, deux neufs) : `AnnulerLaFeuille`.
- La requête de verrou propre à `retirerDevisRecu` : `verrouillerLaSociete`, que la hausse prend aussi.
- Le remplacement d'un prix écrit deux fois (`remplacerPrixAchat` et le changement) : `quiRemplace`.
- L'effet qui levait le masque des lignes écrites (`useRetraits`), refusé par la règle de lint de React : l'état se règle pendant le rendu.
- Le compte « huit endroits » dans l'en-tête de `useRetraits`, faux (19 fichiers) : la commande qui les liste.
- La date redite après un nom qui la porte, dans les deux sources d'un document lu et sous son nom dans « Devis » et « Factures » ; et les trois phrases de cette ligne, écrites dans l'écran : une règle, `recuEnMots`, à côté des sources (`src/lib/devis-fournisseur-lu.ts`), que l'écran affiche.

## Ce qui a été fait autrement, ou refusé, et pourquoi

| Quoi | Pourquoi |
|---|---|
| **La hausse a un « Annuler »**, que la planche n'avait pas | ta règle du 24 décembre, *« Il faut pouvoir faire marche arrière à chaque fois »* : une hausse de 15 % au lieu de 5 % se retaperait prix par prix. Les prix se montrent augmentés pendant six secondes, rien n'est écrit avant |
| **Un prix changé ou augmenté devient le tien** : retirer plus tard le devis d'où il venait ne l'emporte pas | c'est la suite de ta décision du 27 (*« si je retire le prix à la main, il reste sans prix jusqu'à ce que je le modifie »*) : ce que tu as touché, le devis ne le reprend pas. Confirmé par toi le 28 décembre 2026 (« ok ») |
| **« Choisir » et « Augmenter » visent les prix montrés** : une recherche posée les limite | c'est ce que le bouton compte (« Augmenter les 2 prix ») ; un prix caché n'a pas été vu |
| Une étiquette chez un partenaire | refusée : un partenaire vend des heures, pas des plantes ; le bouton n'y est pas |
| Les sept autres copies du nettoyage d'un champ lu par un modèle | relevées, pas fondues : elles diffèrent (borne, espaces, nombre accepté), et les fondre change ce que lisent l'attestation, le ticket, le croquis et le diagnostic |
| La phrase du refus d'une hausse | celle du devis repris, que tu connais déjà (« Entre 0,1 et 100 %. ») : l'écran du devis ne change pas, la fiche la prend |
| Changer un prix ou ajouter une étiquette s'écrivent tout de suite, sans « Annuler » | comme sur ta planche : l'ancien prix reste lisible, barré, et se retape ; une étiquette ajoutée se retire, avec son « Annuler ». Le mode d'emploi disait « Chaque geste a son Annuler », il dit maintenant lesquels |

## La demande

> D'ailleurs, quand je vais chez mon fournisseur et que je veux ajouter un prix à cet endroit-là, c'est là où il faudrait mettre le scan et la possibilité d'importer un fichier. Tu mets importer un fichier et en cliquant dessus, tu mets prendre une photo, la photothèque ou le PDF.

> Une fois que les prix seront établis, il faut sur chaque ligne de prix pouvoir cliquer et modifier le prix si admettons le prix change. Il faut pouvoir supprimer une ligne, ou plusieurs lignes d'ailleurs. Et en haut, j'aimerais la possibilité de rajouter un pourcentage comme on a fait sur le devis. Admettons si tous les ans, au lieu de changer à chaque fois les prix 1 à 1, on rajoute 5, 10, 15% en plus sur l'ensemble des prix. Donc tu fais comme pour le devis, la possibilité de choisir 5, 10, 15 ou de taper un pourcentage soi-même.

Le 27 décembre 2026 :

> Envoie-moi la planche que je choisisse. Non, si je retire le prix à la main, il reste sans prix jusqu'à ce que je le modifie.

> Prix d'une étiquette je choisis la À ensuite tout le reste est bon tu peux coder
> Et Et une étiquette scannée ne garde ni photo ni devis, ça me va. PDF ouvre aussi les fichiers Excel, ça me va aussi.

> Vérifie qu'il n'y a pas de doublon pas de rustine tout soit corriger à la racine
> Je veux des teste en base réel pour vérifier avec plusieurs situation que tout fonctionne et rien n'ai passer ailleurs
> Corrige à chaque problème et revérifie que ça fonctionne
> Pas de batterie

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot (depuis `f670dc554`, avant ce document) | `git status --porcelain \| wc -l` | 27 |
| écritures de `prix_achat` | `git grep -nE 'insert\(prixAchat\)\|update\(prixAchat\)' -- src` | 11, toutes dans `fournisseurs-partenaires.ts` |
| écritures qui changent un prix sur place | `git grep -nE 'set\(\{[^}]*prixHt' -- src/server` | 0 |
| verrous de la société | `git grep -n 'verrouillerLaSociete(' -- src` | 3 lignes : sa définition, le retrait d'un devis, la hausse |
| appelants de `prendreLesLignes` | `git grep -n 'prendreLesLignes(' -- src/app` | 4 lignes : sa définition, l'étiquette, « Prendre ces prix », le devis rangé depuis la liste |
| lecteurs de `lireUnMontantTape` | `git grep -n 'lireUnMontantTape(' -- src` | 15 lignes ; aucune autre ne refuse un prix vide comme `lireUnPrix` (la grille l'efface, le paiement et l'avoir ont leur phrase) |
| écrans qui montent `useRetraits` | `git grep -l "from \"[^\"]*/useRetraits\"" -- src` | 19 fichiers, le tiroir compris |
| écrans qui montent le tiroir | `git grep -l "from \"[^\"]*/TiroirDesRetires\"" -- src` | 17 |
| tiroirs qui disent autre chose qu'un retrait | `git grep -n "situation=" -- src/app` (hors `documents/page.tsx`, une autre prop) | 6 : trois ne sont pas des retraits (une hausse, un envoi, un tri) et reçoivent `annule` ; l'export (le retrait d'une acceptation), les grilles et le vocabulaire sont des retraits |
| écrans de `FeuilleDuTaux`, de `FeuilleMainDoeuvre` | `git grep -l "from \"[^\"]*/FeuilleDuTaux\"" -- src`, de même pour `FeuilleMainDoeuvre` | 4 et 2 |
| copies du nettoyage d'un champ lu par un modèle | `git grep -n '=== "null"' -- src` | 8 : `champDuModele` et sept anciennes |
| « Annuler » sous une feuille, recopiés | `git grep -n "block min-h-\[44px\] w-full text-center text-\[15px\] font-semibold" -- src`, avant | 4 ; 0 après |
| « Cause lit » de la fiche, recopiés | `grep -n "PointsQuiSoufflent />" src/app/reglages/fournisseurs/FournisseursPartenaires.tsx`, avant | 3 ; 1 après (dans `CauseLit`) |
| suites navigateur des appelants | `grep -lE 'atlas-tiroir\|Annuler le retrait\|feuille-remise\|feuille-tva\|feuille-acompte\|feuille-mo\|data-atlas-vivant' scripts/*-e2e.ts` | 36, dont une aide (`_main-oeuvre-e2e.ts`) : 35 |
| suites navigateur des écrans touchés par les corrections de la revue | `grep -lE "feuille-remise\|feuille-tva\|feuille-acompte\|feuille-du-taux\|feuille-hausse\|feuille-du-prix\|feuille-etiquette" scripts/*-e2e.ts` (12), `grep -lE "question-grille\|Votre grille a changé" scripts/*-e2e.ts` (1, le devis repris), plus les idées, la fiche d'un fournisseur, la facture corrigée et la feuille de la main d'œuvre | 17 |
| écrans de `useRetraits` dont aucune suite n'ouvre le tiroir | pour chacun des 19, une suite des 35 qui ouvre son adresse et touche un tiroir (`grep -qF <adresse>` puis `grep -qE "atlas-tiroir\|Annuler"`) | 3 : le vocabulaire, les tarifs des Réglages, les fiches en cours |
| nettoyages du nom d'un prix | `git grep -n 'replace(/\\s+/g, " ").trim().slice(0, 160)' f670dc554 -- src`, puis sans le commit | 3 avant (dont 2 d'avant ce lot), 1 après (`nomDuPrix`) |
| fabriques de la source d'un document lu | `git grep -n "sourceDuDevisLu(\|sourceDeLaFactureLue(" -- src` | 2 définitions, appelées par `origineDuDocument` seul ; toutes deux passent par `jourHorsDuNom` |
| phrases « Reçu le », « Reçue le » | `git grep -n "Reçu le\|Reçue le" -- src`, puis `HEAD` | 3 dans l'écran avant, 0 après ; 3 dans `recuEnMots` |
| autres phrases « <nom> du <date> » | `git grep -nE '» du \$\{\|\$\{[a-zA-Z.]*nom[a-zA-Z]*\} du \$\{' -- src`, et `git grep -nE '`(Devis\|Facture\|Ticket\|Photo) du \$\{' -- src` | 2 : le plan d'arrosage nomme le fournisseur, pas un document ; les chantiers terminés n'écrivent pas de nom. Aucune ne redit sa date |
| phrases du refus d'une hausse | `git grep -n 'Entre 0,1 et' f670dc554 -- src`, et `git grep -n "Écrivez un pourcentage, de 0,1"` | 2 avant ce lot, 3 pendant, 1 après (`HAUSSE_REFUSEE`) |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| `changerPrixAchat`, `changerPrixAction` | `git grep -nE 'set\(\{[^}]*prixHt' -- src/server` : 0, aucun prix ne se change sur place | `git grep -n "changerPrixAction" -- src` : la fiche | `npx tsx scripts/test-gestes-des-prix-db.ts` (même montant, refus, prix retiré, prix d'un devis changé puis devis retiré, un autre patron) ; `test-gestes-des-prix-e2e.ts` étape 2 |
| `augmenterLesPrix`, `augmenterLesPrixAction` | `git grep -n "prixAugmente(" -- src` : le devis repris et la hausse, la même règle | `git grep -n "augmenterLesPrixAction" -- src` : la fiche | `test-gestes-des-prix-db.ts` (centime, prix vus seuls, taux refusés, une société, devis retiré après, chiffrage) ; `test-gestes-des-prix-e2e.ts` étapes 4 et 5 ; `npx tsx scripts/test-hausse-du-devis.ts` |
| Le verrou de la société en `no key update` | `git grep -n 'for("update")' -- src/server/repositories/fournisseurs-partenaires.ts` : 1, la ligne du prix changé, qu'aucun autre verrou ne précède | `git grep -n 'verrouillerLaSociete(' -- src` : 3 | `test-gestes-des-prix-db.ts` : rouge à 2 cas sous `update` (`40P01`, 9 essais sur 10), vert sous `no key update`, deux fois ; `npx tsx scripts/test-devis-retire-emporte-ses-prix-db.ts` 12/12 (seize retraits au même instant compris) |
| `prendreLesLignes` reçoit son origine (`origineDuDocument`, l'étiquette) | `git grep -n "sourceDuDevisLu\|sourceDeLaFactureLue" -- src/app` : une seule fabrique, `origineDuDocument` | `git grep -n 'prendreLesLignes(' -- src/app` : 4 | `test-gestes-des-prix-db.ts` (la source et le document d'un devis pris) ; `test-devis-retire-emporte-ses-prix-db.ts` 12/12 ; `test-fournisseurs-devis-e2e.ts` dans les 35 |
| `lireEtiquette`, `lireReponseEtiquette`, `lireUneEtiquetteAction`, `ajouterLEtiquetteAction` | `git grep -ln "lireObjetJson(" -- src/lib` : la lecture commune du JSON d'un modèle, prise ici | `git grep -n "lireUneEtiquetteAction\|ajouterLEtiquetteAction" -- src/app` : 6 lignes, les actions et la fiche | `npx tsx scripts/test-etiquette-lue.ts` (9 cas) ; `test-gestes-des-prix-db.ts` (lecteur de suite : lue, sans nom, réponse illisible, sans photo ; à la pièce, par sa référence, chez un partenaire) ; le vrai lecteur : **pas vérifiable ICI** (OpenAI rend 429 `insufficient_quota`) ; « Ajouter, étiquette suivante » : **pas vérifié** au navigateur, faute de lecteur |
| `champDuModele` dans `devis-fournisseur-lu.ts` | `git grep -n '=== "null"' -- src` : 8 | `git grep -ln "lireDevisFournisseurLu\|devis-fournisseur-lu" -- src` | `npx tsx scripts/test-devis-fournisseur-lu.ts` 22/22 |
| `lireUnPrix`, `lireUneHausse`, `apercuDeLaHausse`, `apresLaHausse`, `sourceDuPrixTape`, `sourceDeLaHausse` | `git grep -n "Tapez son prix hors taxes" -- src` : la phrase vit dans `lireUnPrix` seule | `git grep -n "lireUnPrix\|lireUneHausse" -- src` : les actions et la fiche | `npx tsx scripts/test-feuilles-du-taux.ts` (vert) ; `npx tsx scripts/test-prix-achat.ts` 26/26 |
| `useRetraits` : `retirerEnsemble`, le masque levé pendant le rendu | `git grep -n "setEcrits\|retirerEnsemble" -- src` | `git grep -l "from \"[^\"]*/useRetraits\"" -- src` : 19 fichiers | les 35 suites navigateur (la ligne sous ce tableau) ; eslint vert sur le crochet (rouge avant, sur la branche, l'effet de `d0ce14933`). Le vocabulaire, les tarifs des Réglages et les fiches en cours : **pas vérifié** par une suite, aucune n'y ouvre le tiroir ; le masque y tombe comme avant, lu dans le code : l'effet ne tournait que sur `[rafraichit]` (`git show d0ce14933 -- src/components/atlas/useRetraits.ts`), la règle pendant le rendu aussi (`useRetraits.ts:145-149`) |
| `FeuilleDuTaux` : `sousTitre`, `signe`, `autre`, la case lue par `chiffreLisible` | `tauxLisible("")` levait une erreur (`DecimalError`), que la case vide d'une étiquette aurait rencontrée ; les deux lectures, comparées par un script sur neuf valeurs, ne diffèrent qu'à trois décimales, et les trois autres feuilles n'ouvrent qu'à deux au plus (`git grep -n "toDecimalPlaces(2)" -- src/lib/acomptes-devis.ts`, `tauxTvaPropose`, `REMISE_PAR_DEFAUT`) | 4 écrans (`git grep -l "from \"[^\"]*/FeuilleDuTaux\"" -- src`) | `test-acomptes-devis`, `test-acomptes-remise-main-doeuvre`, `test-devis-tva-et-main-d-oeuvre`, `test-feuilles-du-devis`, `test-reduction-devis`, `test-tva-multiple`, dans les 35 |
| `TiroirDesRetires` : `annule` | `git grep -n "situation=" -- src/app` : 6, trois disaient « Annuler le retrait » sans en être un | `git grep -l "from \"[^\"]*/TiroirDesRetires\"" -- src` : 17 | `test-idees-e2e.ts` dans les 35 ; `test-gestes-des-prix-e2e.ts` lit « Annuler la hausse de 10 % » ; le tri des idées reçues : **pas vérifié** au lecteur d'écran |
| `AnnulerLaFeuille` | `git grep -n "block min-h-\[44px\] w-full text-center text-\[15px\] font-semibold" -- src` : 4 avant, 0 après | `git grep -l "AnnulerLaFeuille" -- src` : 4, le composant et trois feuilles | `test-feuille-main-oeuvre-e2e.ts`, `test-feuilles-du-devis-e2e.ts` et les suites de la remise et de la TVA, dans les 35 |
| `CauseLit` | `grep -n "PointsQuiSoufflent />" …FournisseursPartenaires.tsx` : 3, puis 1 | `git grep -n "<CauseLit" -- src` : 3, dans la fiche | `test-fournisseurs-devis-e2e.ts` (vise `lecture-devis`) dans les 35 |
| Le picto `images` | `grep -n '"images"' src/components/atlas/reglages/Picto.tsx` | `grep -n '"images"' src/app/reglages/fournisseurs/FournisseursPartenaires.tsx` : la feuille « Importer un fichier » | `test-gestes-des-prix-e2e.ts` étape 1 ; `npx tsx scripts/test-chartes-lisibles.ts` 17/17 |
| La fiche d'un fournisseur (les cinq gestes, `viderLesTiroirs`, les champs de fichier hors de « Devis ») | `grep -n "fermer()" …FournisseursPartenaires.tsx` : les trois tiroirs, par `viderLesTiroirs` seul | `/reglages/fournisseurs` | `test-gestes-des-prix-e2e.ts` (7 étapes) ; `test-fournisseurs-devis-e2e.ts` dans les 35 |
| La fiche du mode d'emploi « Noter le prix d'achat » | `git grep -n "Chaque geste a son" -- src scripts` : 0 ; ses preuves visent les libellés de la fiche | `git grep -n "fournisseur-prix" -- src scripts` : 2 | `npx tsx scripts/test-mode-emploi.ts` 39/39 |
| `HAUSSE_REFUSEE` : la phrase du refus, dans `src/lib/hausse-du-devis.ts` (la revue) | `git grep -n 'Entre 0,1 et' -- src` : 1 | `git grep -n "HAUSSE_REFUSEE" -- src` : `RepriseDuDevis.tsx`, `devis-complet/actions.ts`, `lireUneHausse` | `test-feuilles-du-taux.ts`, `test-hausse-du-devis.ts`, `test-gestes-des-prix-db.ts` (six taux refusés, la phrase lue) ; `test-repartir-du-client-e2e.ts` dans les 17 ; le texte du devis est le même, octet pour octet |
| `nomDuPrix` (la revue) | `git grep -nF 'replace(/\s+/g, " ").trim().slice(0, 160)' -- src` : 1 | `git grep -n "nomDuPrix" -- src` : le prix tapé, `prendreLesLignes`, l'étiquette, le tableur d'un fournisseur (`lignesDuTableau`), `nomDeLEtiquette` | `test-devis-fournisseur-lu.ts` 22/22, `test-etiquette-lue.ts` 9/9, `test-gestes-des-prix-db.ts`, `test-devis-prix-achat-db.ts` 8/8, `test-fournisseurs-partenaires-rls.ts` 19/19 |
| Une étiquette qui n'ajoute rien dit « Réessayez », plus « Donnez son nom » (la revue) | `git grep -n 'ajoutes === 0' -- src` : 1 | `git grep -n "ajouterLEtiquetteAction" -- src/app` : la fiche | `test-gestes-des-prix-db.ts`, la course neuve : une étiquette reprise pendant que son ancien prix se retire, dix fois ; deux issues vues, dont « dit, puis rejouée » |
| `FeuilleDuTaux` : aucun refus avant qu'il ait tapé (la revue) | `git grep -n "aria-invalid" -- src/components/atlas` : 3 ; les trois autres feuilles du taux s'ouvrent sur une valeur lue, et la feuille d'un numéro de compte sur le numéro qu'il porte (`FeuilleDuNumero.tsx:39`) : leur refus ne vient qu'après une frappe | `git grep -l "from \"[^\"]*/FeuilleDuTaux\"" -- src` : 4 | les 12 suites des feuilles dans les 17, dont `test-feuilles-du-devis-e2e.ts` et `test-reduction-devis-e2e.ts` |
| Le refus montré d'une hausse est celui de la dernière (la revue) | `git grep -n "Object.values(.*refuses)" -- src` | `git grep -n "refusDeLaHausse" -- src` : 3, dans la fiche | `test-gestes-des-prix-e2e.ts` dans les 17 ; une hausse refusée puis réussie : **pas vérifié** au navigateur (un refus de hausse ne se provoque pas par l'écran) |
| « Annuler le dernier envoi », « Annuler le dernier tri » quand plusieurs attendent (la revue) | `git grep -n "annule=" -- src/app` : 3, la hausse nomme déjà la dernière | `git grep -n 'annule={' -- src/app/reglages/idee src/app/reglages/idees-recues` : 2, les idées | `test-idees-e2e.ts` dans les 17 ; au lecteur d'écran : **pas vérifié** |
| `lireUneEtiquetteAction` nommée parmi les actions qui n'écrivent rien | `npx tsx scripts/test-ecritures-declarees.ts` relève toute action non déclarée : celle-ci seule | `git grep -n "lireUneEtiquetteAction" -- scripts/test-ecritures-declarees.ts` : 1 | `npx tsx scripts/test-ecritures-declarees.ts` rouge (1 cas), vert après |
| `jourHorsDuNom` dans `sourceDuDevisLu`, `sourceDeLaFactureLue` (vu à l'écran) | `git grep -nE '» du \$\{' -- src` : 0 ; l'inventaire « autres phrases » : aucune ne redit sa date | `origineDuDocument` : tout devis ou facture pris, depuis la liste ou depuis Prix | `test-devis-fournisseur-lu.ts` 23/23 (rouge à 1 cas sur l'ancienne règle) ; `test-gestes-des-prix-db.ts` 25/25 ; `test-devis-retire-emporte-ses-prix-db.ts` 12/12 ; `test-fournisseurs-partenaires-rls.ts` 19/19 ; `test-devis-prix-achat-db.ts` 8/8 ; `test-sans-banque-la-suite-db.ts` 49/49 ; `test-gestes-des-prix-e2e.ts` lit la ligne d'un prix importé et refuse une date dite deux fois |
| `recuEnMots` : la ligne sous un document reçu | `git grep -n "Reçu le\|Reçue le" -- src` : 3, toutes dans `recuEnMots` | `git grep -n "recuEnMots(" -- src` : « Devis » et « Factures » de la fiche | `test-devis-fournisseur-lu.ts` (devis et facture, nommés ou datés, photo, PDF, totaux non lus) ; `test-sans-banque-la-suite-e2e.ts` (« Reçue le … Totaux non lus. »), `test-fournisseurs-devis-e2e.ts` |
| L'« Annuler » de la hausse sous son bouton (vu à l'écran) | `grep -n "{tiroirDesPrix}\|{tiroirDesDevis}" src/app/reglages/fournisseurs/FournisseursPartenaires.tsx` : les deux autres tiroirs se lisent sous ce qu'ils retirent, la liste et les devis | `git grep -n "tiroirDeLaHausse" -- src` : 3, dans la fiche | `test-gestes-des-prix-e2e.ts` (« Annuler la hausse de 10 % ») ; sa place, mesurée par le script qui regarde : dans l'écran sans défiler |

Les 35 suites navigateur des appelants, jouées par `npm run test:e2e -- --seulement` sur leurs noms (la commande de l'inventaire), avant les corrections de la revue : **35/35**. Les 17 des écrans que ces corrections touchent, rejouées après : **17/17**. Puis, après les deux corrections vues à l'écran (la date, l'« Annuler » de la hausse), les 6 suites qui ouvrent la fiche d'un fournisseur (`grep -l "fiche-societe\|reglages/fournisseurs" scripts/*-e2e.ts` : `test-gestes-des-prix`, `test-fournisseurs-devis`, `test-sans-banque-la-suite`, `test-assistant-joint-le-devis`, `test-marche-arriere`, `test-prix-negatif-partout`) : **6/6**.

## La revue indépendante

Le skill `revue-des-oublis`, une fois, sur le diff non commité au-dessus de `f670dc554`. Treize trouvailles, chacune relue dans le code :

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| le mode d'emploi contre les gestes de la fiche (`src/lib/fiches-mode-emploi/entreprise.ts`, `FournisseursPartenaires.tsx` : `apres(await changerPrixAction`, `apres(await ajouterLEtiquetteAction`) | « Chaque geste a son Annuler » était faux pour un prix changé et une étiquette ajoutée | vrai ; la phrase dit lesquels (`src/lib/fiches-mode-emploi/entreprise.ts:259`), l'en-tête de la suite aussi ; `git grep -n "Chaque geste a son" -- src scripts` : 0. Les deux gestes restent comme sur la planche |
| ce que rend « Annuler » (`src/components/atlas/useRetraits.ts`, `annuler`) contre ce que disent les tiroirs (`git grep -n "annule=" -- src/app`) | « Annuler les envois » alors qu'« Annuler » ne rend que le dernier | vrai ; « le dernier envoi » (`src/app/reglages/idee/UneIdee.tsx:295`), « le dernier tri » (`src/app/reglages/idees-recues/IdeesRecues.tsx:171`) |
| les phrases du refus d'une hausse (`git grep -n 'Entre 0,1 et' f670dc554 -- src`) | une seconde phrase pour la même règle ; la raison donnée pour la laisser était fausse | vrai ; une seule phrase, `HAUSSE_REFUSEE` (`src/lib/hausse-du-devis.ts:37`), lue par `RepriseDuDevis.tsx:105`, `devis-complet/actions.ts:770`, `feuilles-du-taux.ts:87` ; `git grep -n 'Entre 0,1 et' -- src` : 1 |
| le document contre les suites jouées (`docs/lot-gestes-des-prix-du-fournisseur.md`) | le résultat des 35 suites manquait | vrai ; 35/35 écrit sous le tableau « casser ailleurs », puis 17/17 et 6/6 (`grep -n "35/35" docs/lot-gestes-des-prix-du-fournisseur.md`) |
| les écrans touchés contre `.claude/rules/regarder-l-ecran.md` | aucun écran regardé | vrai ; regardés sur le build de production (`next start`, iPhone 13, treize images ouvertes une à une ; « Les écrans regardés ») : deux défauts de plus en sont sortis |
| pour chacun des écrans de `useRetraits` (`git grep -l "from \"[^\"]*/useRetraits\"" -- src`), une suite qui ouvre son tiroir | le vocabulaire monte le crochet changé sans suite qui ouvre son tiroir | vrai, et deux autres de même ; dit « pas vérifié », avec la lecture qui montre que le masque tombe comme avant (`useRetraits.ts:145-149`, `git show d0ce14933 -- src/components/atlas/useRetraits.ts`) |
| les refus de la hausse (`augmentations.refuses`, une clé neuve par hausse, `FournisseursPartenaires.tsx`) | un refus restait affiché après une hausse réussie | vrai ; le refus montré est celui de la dernière hausse posée (`FournisseursPartenaires.tsx:953-954`) |
| la feuille de l'étiquette à son ouverture (`src/components/atlas/FeuilleDuTaux.tsx`) | case vide refusée avant toute frappe, la feuille s'ouvrait en alerte | vrai ; un refus ne se dit qu'après une frappe (`FeuilleDuTaux.tsx:98`, `FeuilleDuTaux.tsx:107`) |
| la mémoire du dépôt (`HANDOVER.md`, `ARCHITECTURE.md`, `TODO.md`) | « passe par `remplacerPrixAchat` », et un renvoi à une entrée de `TODO.md` retirée | vrai ; « s'écrit par `quiRemplace` », et ses trois chemins (`HANDOVER.md:289`) ; le renvoi pointe `HANDOVER.md` |
| le document de la planche (`docs/lot-planche-prix-du-fournisseur.md`) | il disait « dessiné », « rien dans `src/` » | vrai ; il dit « codé sur la branche » (`docs/lot-planche-prix-du-fournisseur.md:20`) et renvoie ici |
| la page du document (`node scripts/md-en-page.mjs`) | elle manquait | vrai ; faite (`docs/lot-gestes-des-prix-du-fournisseur.html`), refaite à chaque version |
| les chemins de « Donnez son nom » (`git grep -n "Donnez son nom" -- src/app/reglages/fournisseurs/actions.ts`) | une étiquette qui n'ajoutait rien le répondait, alors que seul un prix retiré entre-temps y mène | vrai ; le nom se lit avant (`actions.ts:324`), « rien d'ajouté » dit « Réessayez » (`actions.ts:341`) ; la course neuve (`scripts/test-gestes-des-prix-db.ts:441`) le prouve |
| les commentaires déplacés (`FournisseursPartenaires.tsx`, `function Rien`) | le commentaire de `Rien` restait au-dessus de `CauseLit` | vrai ; remis au-dessus de `Rien` (`FournisseursPartenaires.tsx:303`) |
| ce qu'elle n'a pas pu vérifier | la visite guidée (`appli/visite-guidee.html`) fige encore l'ancienne partie « Prix » | la refaire demande une base de démonstration amorcée ; elle attend ton « oui », comme pour les lots précédents (`docs/lot-corriger-la-facture.md`) |

Deux défauts sont venus après elle, vus à l'écran (« Les écrans regardés ») : la date redite, l'« Annuler » de la hausse hors de l'écran. Corrigés, éprouvés (lignes du tableau « casser ailleurs »), **pas relus par une seconde revue**.

## Les tests

| Suite | Résultat |
|---|---|
| `npx tsx scripts/test-gestes-des-prix-db.ts` (neuve, sous `atlas_app`, par les actions) | 24/24 deux fois, puis 25/25 après la revue. Les situations : changer un prix tapé (référence et unité gardées), le même montant écrit autrement, un refus dit comme à l'ajout, un prix déjà retiré, un prix de devis changé puis le devis retiré ; une hausse de 5 % au centime (0,33 € devient 0,35 €), les seuls prix vus (un prix arrivé, un prix retiré entre-temps), un taux à virgule, six taux refusés, des prix d'une autre société glissés, un prix augmenté puis son devis retiré, le chiffrage qui ne propose que le prix augmenté ; l'étiquette à la pièce sans devis, reprise l'an d'après par sa référence, refusée sans prix, sans nom, chez un partenaire ; la lecture par un lecteur de suite ; la source d'un devis pris ; une hausse et un retrait de devis vingt fois au même instant, un changement et une hausse dix fois, un changement et un retrait de devis dix fois, un devis pris pendant une hausse dix fois, une étiquette reprise pendant que son ancien prix se retire dix fois (la revue) ; un autre patron ; la société témoin et celle de B relues à l'identique |
| `npx tsx scripts/test-etiquette-lue.ts` (neuve) | 9/9 |
| `npx tsx scripts/test-feuilles-du-taux.ts` (quatre cas neufs) | vert |
| `test-devis-retire-emporte-ses-prix-db` (12/12), `test-hausse-du-devis`, `test-devis-fournisseur-lu` (22/22, puis 23/23 avec la date dite une fois), `test-prix-achat` (26/26), `test-chiffre-saisi`, `test-mode-emploi` (39/39), `test-todo-sans-titre-menteur` | verts, rejoués après la revue |
| les suites en base qui appellent les actions ou le dépôt des fournisseurs (`grep -lE "reglages/fournisseurs/actions\|repositories/fournisseurs-partenaires" scripts/*.ts` : 18, dont 2 du navigateur), après la revue | `test-fournisseurs-partenaires-rls` 19/19, `test-devis-prix-achat-db` 8/8, `test-prix-negatif-partout-db`, `test-main-oeuvre-partenaire-db` 10/10, `test-corriger-chez-la-comptable-db` 13/13, `test-grand-ticket-db`, `test-jour-d-une-piece-recue-db` 2/2, `test-dossier-simule-db` 19/19, `test-main-oeuvre-dictee-db` 28/28, `test-main-oeuvre-s-additionne-db` 10/10, `test-pour-mon-comptable-db` 26/26, `test-rectifications-db` 20/20, `test-sans-banque-la-suite-db` 49/49 ; `test-ecritures-declarees` **rouge** (1 cas : la lecture d'une étiquette ne disait pas pourquoi elle n'écrit rien), vert une fois nommée |
| gardes : pansements, doublons, code mort, couches, chartes, chiffre dans la case, flèches, nom Cause, toujours un retour, une seule recherche, tirets (`test-aucun-tiret`, `test-garde-tirets`), `test-garde-doublons` | verts |
| `npx tsc --noEmit`, eslint sur les fichiers touchés | verts |
| `test-gestes-des-prix-e2e.ts` (neuve, seule) | 7/7 étapes, après deux corrections de la suite elle-même (elle lisait la base avant la fin de l'écriture du tiroir ; elle cherchait le refus par `role="alert"`, que la fiche ne pose pas) |

## Les écrans regardés

Le build de production de la branche, sur un iPhone 13 émulé, compte de démonstration, un fournisseur neuf, un tableur de quatre prix importé par « Importer un fichier ». Le script qui regarde (hors du dépôt) prend treize images ; chacune a été ouverte.

| Image | Ce qu'elle montre |
|---|---|
| Prix vide | « Ajouter ce prix », « Scanner une étiquette » en vert, « Importer un fichier » dessous ; ni « Augmenter » ni « Choisir » sans prix |
| La feuille « Importer un fichier » | Prendre une photo, Photothèque, PDF, Annuler |
| Le tableur lu | le bloc « Cause lit », puis les quatre lignes cochées dans Prix, sans passer par « Devis » |
| Les prix pris | les quatre prix ; sous chacun, **« Lu sur le devis « Devis du 27/12/2026 » du 27/12/2026 »** : la date redite, corrigée depuis, revue : « Lu sur le devis « Devis du 27/12/2026 » » |
| La feuille d'un prix | « Laurier-palme C5L », « Son prix hors taxes, par pièce », la case sur 9,9 €, Enregistrer, Annuler |
| Un prix refusé | « « abc » n'est pas un prix. » après la frappe, Enregistrer éteint ; rien avant la frappe |
| Le prix changé | 9,90 € barré, 26,50 €, « Tapé le 27/12/2026 » |
| « Choisir » | quatre ronds, « 2 prix choisis », « Retirer les 2 prix », Annuler |
| La hausse | 5, 10, 15 %, la case ; à 10 % : « Laurier-palme C5L, 26,50 € devient 29,15 € », « Et ainsi de ses 4 prix, au centime le plus proche », « Augmenter les 4 prix de 10 % » |
| La hausse posée | les prix barrés et augmentés ; **son « Annuler » était sous la liste, hors de l'écran dès quatre prix**. Corrigé : « Augmentés à l'instant, Annuler » se lit sous « Augmenter les prix », dans l'écran sans défiler (mesuré : à 302 px du haut sur 844) ; son nom pour le lecteur d'écran : « Annuler la hausse de 10 % » |
| La hausse annulée | les prix d'avant, aucun barré de hausse |
| « Devis » | « Devis du 27/12/2026 », dessous « tarif.csv » ; avant, « Reçu le 27/12/2026, tarif.csv » redisait la date du nom |

Pas regardé : la feuille d'une étiquette lue, faute de lecteur ici (OpenAI à sec) ; l'image de la page entière montre derrière la fiche la barre « PDF, photo ou Excel » de la liste des fournisseurs, hors de l'écran, d'avant ce lot.

## La batterie

Pas jouée : tu as dit « Pas de batterie ». Niveau 3 (`npm run niveau` : la migration 0273 du lot de l'étiquette, sur la même branche), `npm run verifier:avant-livraison` attend ton « oui ».

## La mesure

- trouvé par la revue : 13
- trouvé par la session en l'éprouvant : 6 (un prix changé pendant une hausse faisait échouer la hausse ; « Annuler le retrait » sur une hausse, un envoi d'idée et un tri ; la case vide d'une étiquette aurait levé une erreur ; l'effet du masque refusé par le lint, venu du lot d'avant ; et, à l'écran après la revue, la date redite sous un prix importé et sous son devis, venue de `main`, et l'« Annuler » de la hausse hors de l'écran)
- trouvé par le patron après livraison : 1 (le 28 décembre 2026 : la photo de l'étiquette du photinia, prise dans sa photothèque par « Importer un fichier », se lisait comme un devis, se gardait sous « Devis » et disait « 1 ligne laissée de côté » ; « Scanner une étiquette » n'ouvre que l'appareil. Corrigé par `docs/lot-etiquette-importee.md`)

## Ce qui reste ouvert

| Quoi | Qui le tranche |
|---|---|
| Le vrai lecteur d'étiquettes, sur tes deux photos du photinia, puis « Ajouter, étiquette suivante » | toi, sur ton espace, une fois le lot sur `main` |
| ~~Un prix changé ou augmenté reste quand son devis part~~ | tranché le 28 décembre 2026 (« ok ») : il reste, comme aujourd'hui (`docs/lot-visite-sur-main.md`) |
| ~~Les prix déjà importés chez toi gardent l'ancienne phrase (« … « Devis du 12/11/2026 » du 12/11/2026 ») : elle est écrite dans chaque prix, la correction ne vaut que pour les prochains. La réécrire touche tes données~~ | tranché le 28 décembre 2026 (« Retire moi les ancien date ») : migration 0275, `docs/lot-dates-et-visite-des-prix.md` |
| La batterie, puis `main` | ton « oui », puis ton go |
| ~~La visite guidée montre encore l'ancienne partie « Prix »~~ | refaite le 28 décembre 2026 (« corrige la visite guidée ») : `docs/lot-dates-et-visite-des-prix.md` |
