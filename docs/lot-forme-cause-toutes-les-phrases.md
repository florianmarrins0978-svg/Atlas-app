# Reprendre son devis, lot 1 : la forme Cause, avec toutes ses phrases

*27 décembre 2026, branche `claude/pensive-noether-enq6ik`. Niveau 3 : la batterie (`npm run verifier:avant-livraison`) et `main` attendent son go.*

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| la photo lit chaque phrase que son devis écrit en plus (la verte sous les lignes, un slogan), où qu'elle soit | **fait** | `phrases` dans la consigne et la relecture, `src/server/ai/services/lire-allure-devis.ts` ; `test-lecture-allure-devis.ts` |
| chaque phrase se pose à sa place, dans sa couleur, à la taille de son cadre | **fait** | `texteDeLaPhoto`, `src/lib/logo-de-la-photo.ts` ; mesurée par `mesureDuTexte`, `src/server/pdf/document-commun.ts` |
| plusieurs textes, chacun gardé ou retiré, et retiré il garde sa ligne pour revenir | **fait** | `PlacesDuPapier.textes` (six au plus), `src/lib/places-du-papier.ts` ; une ligne et un interrupteur par texte, `PlacerClient.tsx` |
| la poignée du coin agrandit chaque texte, comme le logo | **fait** | la poignée sur le texte choisi, `PlacerClient.tsx` ; vue à l'écran (ci-dessous) |
| la phrase posée ne va plus dans « Notes / conditions » | **fait** | `pied` retiré de la consigne ; `conditions.textePied` n'est plus écrit par la photo ; `eprouver-photo-du-devis.mts` : « sa phrase n'est plus recopiée dans son bas de page » |
| un texte posé sous les lignes : le PDF arrête le corps au-dessus | **fait** | `ctx.plancher`, `hautDesTextesDuBas`, `document-commun.ts` ; `test-logo-a-sa-place-pdf.ts` ; PDF regardé (ci-dessous) |
| la consigne jouée sur un vrai modèle | **pas vérifiable ICI** : crédit OpenAI de la session épuisé (429, `credit_balance_exhausted`) | `scripts/eprouver-phrases-de-la-photo.mts`, à jouer sur son espace |
| la forme en tableau, la référence par ligne, la case TVA par taux | **lot 2**, pas commencé | `TODO.md` |

## Ce que la correction a supprimé

- la lecture du `pied` (consigne et relecture), et l'écriture de la phrase dans `conditions.textePied` : c'est elle qui recopiait la phrase dans ses notes ;
- `PlacesDuPapier.texte` (un seul texte) : remplacé par `textes`, la clé d'avant ne se lit plus qu'en premier texte (`lireTextes`), pour les factures émises qui la portent ;
- le `HAUT_DU_PIED` local de `PlacerClient.tsx` : `HAUT_DU_PIED_DE_PAGE` de la règle ;
- `useFichierPret`, `useTexteALEcran`, `texteDeLEnTete` : leurs formes à plusieurs (`useFichiersPrets`, `useTextesALEcran`, `texteAPoser`) les remplacent, aucune copie ne reste (`git grep` : 0) ;
- l'aimant du milieu de la hauteur dans `aimanterTexte` : le milieu de la page est devenu la frontière entre l'en-tête et le bas ;
- la comparaison de mots écrite pour l'occasion (`memeMots`) : `normaliserEnMots` (`src/lib/recherche-client.ts`) la remplace.

## Ce qui a été fait autrement, et pourquoi

- **Ses textes restent, la photo ajoute** au lieu de remplacer : « Valider » applique tout le brouillon, il aurait perdu son slogan.
- **Une phrase qui tombe entre l'en-tête et le milieu de la page remonte dans l'en-tête, et l'écran le dit** : ses devis écrivent là le client et les lignes. Elle n'est pas refusée, il la glisse où il veut.
- **Une phrase que son bas de page imprime déjà ne se pose pas** : une photo d'avant ce lot y a rangé sa phrase, elle sortirait deux fois.

## La demande

> Mais il y a également une phrase en vert sous les lignes du devis. Et je pense que cette phrase-là, il faut la reprendre aussi.

> si un autre devis arrive avec une phrase en couleur à un autre endroit, il faut qu'il puisse la capter et la remettre. Avec la possibilité de la supprimer ou non.

> Et le logo et la phrase faut pouvoir l'agrandir comme c'est déjà le cas avec notre devis

> Faut pouvoir les supprimer les colonne si on veux ensuite oui tu peux coder ça

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot | `git diff --name-only origin/main...HEAD` | 27 |
| écrans atteints | `npm run niveau` | 88 |
| lecteurs de l'ancienne clé `texte` dans `src/` | `git grep -n -E 'places\??\.texte\b' -- src` | 0 |
| anciens noms restés | `git grep -n -E 'useFichierPret\b\|useTexteALEcran\|texteDeLEnTete\b' -- src scripts` | 0 |
| `PLANCHER` encore lu dans le PDF | `grep -n '\bPLANCHER\b' src/server/pdf/document-commun.ts \| wc -l` | 8 : sa définition, un commentaire, les deux mises à zéro du plancher, son relèvement, la page neuve, l'écart du pied, l'export `PIED_DOCUMENT` ; chacune voulue |
| suites qui appellent le code touché | `{ git grep -l -E 'composerDevisPdf\|composerFacturePdf\|composerDocument' -- scripts; git grep -l -E 'places-du-papier\|logo-de-la-photo\|texte-encadre\|lire-allure-devis\|document-commun' -- scripts; } \| grep -v "^scripts/_" \| sort -u` | 50 : 44 suites, 2 suites navigateur, 4 scripts (`capture-*`, `eprouver-photo-du-devis`) |
| suites navigateur des écrans touchés | `npm run test:e2e -- --seulement "placer-mon-logo,allure-de-mes-devis,apercu-colle,devis-facture-a-l-encre"` | 4 |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| `textes` au lieu de `texte` (`places-du-papier.ts`) | `git grep -n -E 'places\??\.texte\b' -- src` : 0 | `npm run niveau` : 88 écrans | `npx tsx scripts/test-places-du-papier.ts` 89 cas, `test-places-du-papier-db`, `test-reglages-du-papier`, `test-allure-de-la-facture-db` : verts ; `npm run test:e2e -- --seulement "placer-mon-logo"` 34 sur 34, deux fois |
| le plancher de la première page (`ctx.plancher`) | `grep -n '\bPLANCHER\b' src/server/pdf/document-commun.ts \| wc -l` : 8, voulus | `git grep -l -E 'composerDevisPdf\|composerFacturePdf\|composerDocument' -- src \| wc -l` : 12 fichiers ; `-- scripts` : 34 suites | les 44 suites des appelants (`npx tsx scripts/<suite>.ts`, une à une, base montée) : 44 vertes, dont `test-mise-en-page-devis`, `test-facture-pdf`, `test-libelle-sans-limite-pdf`, `test-pdf-un-seul-trait-avant-le-pied` |
| la lecture rend `phrases` (`lire-allure-devis.ts`) | `git grep -n 'pied' scripts/eprouver-photo-du-devis.mts` : le banc attendait l'ancien bas de page, réécrit | `git grep -ln 'reprendreAllureLue\|lireAllureDevis' -- src` : l'action de la photo et le service | `npx tsx scripts/test-lecture-allure-devis.ts` et `test-allure-photo-db` : 0 échec ; `npx tsx scripts/eprouver-photo-du-devis.mts` : 38 sur 38 ; vrai modèle : **pas vérifié** (429) |
| l'aperçu montre les textes du bas (`pieces.tsx`, `Feuille`) | `git grep -n 'allure-feuille-texte' -- src` : la seule `Feuille` | `git grep -ln 'documents/pieces"\|from "\.\./pieces"\|from "\./pieces"' -- src/app` : 6 écrans de Réglages, documents | `npm run test:e2e -- --seulement "allure-de-mes-devis,apercu-colle,devis-facture-a-l-encre"` : 17, 5 et vert |
| les crochets à plusieurs textes (`texte-encadre.tsx`) | `git grep -n -E 'useFichierPret\b\|useTexteALEcran' -- src` : 0 | `git grep -ln 'texte-encadre"' -- src` : 3 | `npm run test:e2e -- --seulement "placer-mon-logo,allure-de-mes-devis"` : verts |
| les fiches du mode d'emploi (`entreprise.ts`, `reglages.ts`) | `grep -n 'Allumez « Un texte »' docs/assistant-questions-reponses.md` : 0 après régénération | `git grep -ln 'fiches-mode-emploi' -- src` : 1 (le mode d'emploi de l'assistant) | `npx tsx scripts/test-mode-emploi.ts` 39 sur 39 ; `npx tsx scripts/engendrer-questions-reponses.ts` : 589 questions |

**Les écrans regardés** (serveur de l'atelier, compte de démonstration) : « Placer mon logo » montre la phrase verte sous les lignes, sa poignée, sa ligne avec « Arquer » et son interrupteur ; « L'allure » montre l'écran de la photo et ce qui a été repris (« votre phrase », la phrase refusée dite). Le PDF : un devis court porte la phrase à sa hauteur, sous le pied ; une facture longue arrête ses lignes de la page 1 au-dessus de la phrase. Le badge « 1 Issue » des captures est l'avertissement du serveur de développement sur `eval()` (politique de sécurité de la page), propre au mode développement, sans lien avec ce lot.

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

Trouvé hors de la revue : le cas navigateur « glissé au bas de la page » était rouge (`t` 147). Le doigt visait 85 % de la page, hors de la fenêtre une fois l'écran descendu. La suite fait venir la page sous le doigt et vérifie que le point est dans la fenêtre ; verte deux fois de suite.

## La mesure

- trouvé par la revue : 12
- trouvé par le patron après livraison : 0

Sur les 12 : 11 corrigées, 1 remise à lui (la place de la phrase sur un devis de plusieurs pages).

## Les contrôles

| Contrôle | Résultat |
|---|---|
| `npx tsc --noEmit` | propre |
| suites du lot | `test-places-du-papier` 89 cas ; `test-logo-de-la-photo` 30 ; `test-lecture-allure-devis` 0 échec ; `test-allure-photo-db` 0 échec ; `test-logo-a-sa-place-pdf` vert |
| suites des appelants | 44 sur 44 |
| suites navigateur | 4 sur 4 ; `placer-mon-logo` 34 sur 34, deux fois après la correction |
| au doigt | `eprouver-photo-du-devis.mts` 38 sur 38 |
| gardes | doublons, couches, code mort, pansement, chartes, flèches, nom Cause, retour, chiffre dans la case, une recherche, tirets, polices, `TODO.md` : verts ; `garde-tirets` et `garde-doublons` sur chaque fichier : rien |
| état dégradé | chaque correction de la revue retirée tour à tour : son cas rougit |
| batterie | **pas jouée** : attend son go |

## Ce qui reste ouvert

| Point | Qui le tranche |
|---|---|
| la batterie `npm run verifier:avant-livraison`, puis `main` | lui, par son go |
| la phrase du bas sur un devis de plusieurs pages : page 1 où il l'a placée (aujourd'hui), ou la dernière page sous le total | lui |
| « pas de fond quand la photo n'en a pas » (la planche) contre *le fond que la photo ne montre pas reste le sien* (`placesDeLaPhoto`) | lui |
| la consigne `phrases` par un vrai modèle : `npx tsx scripts/eprouver-phrases-de-la-photo.mts` | une session lancée sur son espace |
| lot 2 : le tableau en cases, la référence par ligne, la case TVA par taux | la session suivante |
