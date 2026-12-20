# L'exemple d'une case vide reste pâle

**20 décembre 2026 : la batterie commune est jouée, verte (742 suites base, 262 suites navigateur), et ce lot est sur `main`** : `docs/lot-batterie-commune-20-decembre.md`.

**Le 18 décembre 2026.** Chaque affirmation porte le fichier qui la fonde ou
la commande jouée.

**État : codé sur la branche `lot/exemples-pales`, suites du lot jouées
contre une base montée (navigateur). Niveau 3 (`globals.css`, et l'argent :
`npm run niveau`). Il a dit le même jour *« Ne lance pas de batterie »* : la
batterie n'est pas jouée, le lot attend son « oui » et ne part pas sur
`main` (le garde-fou la réclame pour ce niveau).**

## La demande

> « Oui ils doivent rester pâle
>
> Non le bandeau ni touche pas
> Ne lance pas de batterie »

Ses réponses à deux questions du lot de l'encre et du lot du glissé
(`docs/lot-devis-facture-a-l-encre.md`, `docs/lot-facture-comme-le-devis.md`) :
l'exemple d'une case vide, passé à l'encre en italique, doit rester pâle ; le
bandeau de mise en forme ne va pas sur l'écran « Facture ».

## Le verdict, point par point

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| l'exemple d'une case vide, sur le devis et la facture | **corrigé** : il reprend le gris qu'il a hors de la pièce, et l'italique ajouté part | la suite de l'encre compare chaque exemple à lui-même, règle de la pièce retirée (`exemplesQuiChangent`) : rouge sur l'ancien code, vert ensuite (« Les suites jouées ») |
| « Titre (optionnel) », sur le devis et la facture | **corrigé**, trouvé par la revue : son exemple prenait la moitié de l'encre (`#8b8a87`) au lieu de la moitié de son gris (`#a2a19c`) | `node_modules/tailwindcss/preflight.css:298-300` peint un exemple sans règle à la moitié de la couleur de sa case ; la case du titre est en `inkSoft` (`DevisCompletClient.tsx:1648`, `FactureClient.tsx:782`), que la pièce passe à l'encre |
| le bandeau sur l'écran « Facture » | **rien ne change**, sa réponse | aucun fichier du bandeau dans `git diff --name-only origin/main` |
| la batterie | **pas jouée**, sa consigne | le lot attend sur sa branche |

**Pourquoi retirer la règle de l'encre ne suffisait pas.** La pièce réécrit
`--atlas-muted` et `--atlas-inkSoft` à l'encre (`globals.css`,
`.atlas-a-l-encre`). L'exemple d'une case lisait ces deux noms
(`.atlas-case::placeholder`, `.atlas-recherche::placeholder`, l'exemple de la
description en `colors.muted`) : la règle retirée, il serait resté à l'encre,
droit. Une variable réécrite ne rend plus sa valeur d'avant. L'exemple lit donc
deux variables à lui, posées par `variablesCharte` avec les jetons de la
charte, que la pièce ne réécrit pas.

## Ce que la correction a supprimé

| Supprimé | Pourquoi |
|---|---|
| la règle `.atlas-a-l-encre :is(input, textarea)::placeholder, .atlas-a-l-encre [data-atlas="exemple-de-la-description"]` (encre, `opacity: 1`, italique) | c'est elle qu'il ne veut pas |
| la lecture de `--atlas-muted` par `.atlas-case::placeholder`, et de `--atlas-inkSoft` par la règle des recherches | remplacées par `--atlas-exemple` et `--atlas-exempleDoux`, que la pièce ne réécrit pas |
| `colors.muted` sur l'exemple de la description | remplacé par `colors.exemple` |
| le cas « l'exemple d'une case vide est à l'encre, en italique » de la suite | il réclamait ce qu'il a refusé (`CLAUDE.md` §5 bis) |
| la lecture d'une couleur par ses seuls chiffres, dans la suite | elle lisait `oklab(…)` comme du noir : la suite était aveugle à l'exemple du titre |

**Ce qui a été ajouté, et pourquoi.** Deux variables (`chartes.ts:810-811`),
un jeton (`design-tokens.ts:45`) et une règle pour les deux titres
(`globals.css`, `titre-devis`, `titre-facture`). Rien ne pouvait se retirer à
la place : la valeur d'avant n'existe plus sous l'ancien nom, dans la pièce.

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot | `git diff --name-only origin/main` | 16 (avec ce document et les trois pages des documents) |
| écrans atteints | `npm run niveau` | 90 |
| lignes des règles d'exemple de `globals.css` | `grep -cE '::placeholder ?[,{]\|::placeholder,?$' src/app/globals.css` | 6 (4 règles) |
| cases à exemple dans les routes de la pièce | `grep -rnE 'placeholder=' 'src/app/chantiers/[id]/devis-complet' 'src/app/chantiers/[id]/prix' 'src/app/chantiers/[id]/export' 'src/app/chantiers/[id]/facture' 'src/app/devis/[jeton]' 'src/app/factures/[jeton]' src/app/documents/pdf --include=*.tsx \| wc -l` | 37 |
| exemples posés en texte, hors d'un `::placeholder` | `grep -rn "{placeholder}" src --include=*.tsx` | 15 lignes, une seule en texte (`DescriptionMiseEnForme.tsx:249`), les autres sont des attributs |
| appelants de `variablesCharte` | `grep -rn 'variablesCharte(' src \| grep -v '^src/lib/chartes.ts' \| wc -l` | 4 (`layout.tsx:117`, `ApparenceClient.tsx:97, 293`, `PorteDeNuit.tsx:71`) |
| fichiers qui emploient `atlas-case` | `git grep -l 'atlas-case' -- src/app src/components \| grep -v globals.css \| wc -l` | 5 (3 hors de la pièce) |
| fichiers qui emploient la règle des recherches ou de la coordonnée | `git grep -l 'ChampRecherche\|atlas-recherche\|coordonnee-client' -- src/app src/components \| grep -v globals.css \| wc -l` | 13 |
| règles d'exemple hors de la pièce qui lisent un nom que la pièce réécrit | `git grep -nE 'placeholder:text-\[color:var\(--atlas-inkSoft\|::placeholder \{ color: var\(--muted\|placeholder \{ color: \$\{colors\.muted' -- src` | 4, laissées (ci-dessous) |
| exemples qui changeaient avec la règle de la pièce, mesurés à l'écran | `npm run test:e2e -- --seulement "devis-facture-a-l-encre"`, la toile d'un pixel, avant la règle des titres | 2 (« Titre (optionnel) », devis et facture) |

**Les quatre règles laissées** : `globals.css:1085` (la porte de connexion),
`CompteClient.tsx:45`, `SectionDoubleVerification.tsx:140`,
`OutilsDuTexte.tsx:299` (les Réglages). Aucun de ces écrans n'est sous la
pièce : le nom qu'ils lisent n'y est jamais réécrit, et leur gris est celui
d'avant. Les passer à `--atlas-exemple` serait un changement hors de sa
demande.

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| `--atlas-exemple`, `--atlas-exempleDoux` dans `variablesCharte` (`chartes.ts:810-811`) | `grep -rn 'variablesCharte(' src` : 4 appelants, tous par la fonction, aucun ne recopie les jetons ; `toutesLesVariables` les reprend (`chartes.ts:861`) | `npm run niveau` : 90 écrans (`<html>` les porte tous) | `npx tsx scripts/test-chartes.ts` vert (le gabarit et la chaîne CSS posent les mêmes variables) ; `npm run test:e2e -- --seulement "chartes-e2e,charte-suit-le-doigt"` vert |
| `.atlas-case::placeholder` et la règle des recherches lisent les deux variables | `git grep -l 'atlas-case' -- src/app src/components` : 5 fichiers ; la règle des recherches : 13 | hors de la pièce, la même valeur par construction (`chartes.ts:810-811` : les jetons `muted` et `inkSoft`) | `npm run test:e2e -- --seulement "adresse-suggestions,test-nouveau-chantier,fiche-client-e2e,case-du-prix-pleine,envoi-client,feuille-envoi-lisible"` vert ; la valeur hors de la pièce relevée par la suite de l'encre, `#8a8578` (« ailleurs ») |
| la règle d'encre de l'exemple retirée (`globals.css`) | `git grep -n 'exemple-de-la-description' -- src scripts` : le repère reste, la suite le lit | les 6 gabarits de `PieceALEncre`, le bandeau, l'aperçu du PDF | `npm run test:e2e -- --seulement "devis-facture-a-l-encre"` : 17 écrans comparés, plus le devis et la facture à corriger |
| `colors.exemple` sur l'exemple de la description (`DescriptionMiseEnForme.tsx:247`) | `grep -rn "{placeholder}" src --include=*.tsx` : le seul exemple posé en texte | `grep -rn "<DescriptionMiseEnForme" src` : le devis et la facture à corriger | `npm run test:e2e -- --seulement "devis-facture-a-l-encre,devis-papier,devis-tva-et-main-d-oeuvre,papier-facture"` vert ; vu rouge en remettant `colors.muted` (4 cas) |
| la règle des deux titres (`globals.css`, `titre-devis`, `titre-facture`) | `npm run test:e2e -- --seulement "devis-facture-a-l-encre"`, la toile d'un pixel sur les 17 écrans : aucun autre exemple ne change | `git grep -n 'data-atlas="titre-devis"\|data-atlas="titre-facture"' -- src` : 2 cases | `npm run test:e2e -- --seulement "devis-facture-a-l-encre,devis-expire,geste-muet-page-vieillie,papier-facture,test-planning-e2e"` 5/5 ; vu rouge avant la règle (3 cas) |
| la suite de l'encre : lecture par la toile, exemples comparés, une ligne vide sur la facture | `grep -ln 'getComputedStyle' scripts/*-e2e.ts \| wc -l` : 60 suites lisent un style calculé, chacune à sa façon, non touchées | aucune suite ne l'importe : `grep -rln "test-devis-facture-a-l-encre" scripts src` ne sort qu'elle et un commentaire de `globals.css` | `npm run test:e2e -- --seulement "devis-facture-a-l-encre"`, rouge puis verte à chaque étape (« Les suites jouées ») |

## Les suites jouées

Base montée ici (`source scripts/monter-base-locale.sh`), suites navigateur
sous le rôle `postgres`, une à la fois.

| Ce qui a été joué | Sur quel état | Résultat |
|---|---|---|
| `npm run test:e2e -- --seulement "devis-facture-a-l-encre"` | la suite neuve, le code de `main` | 0/1 : 5 cas rouges, chaque exemple « en #1c1c1a italique sur la pièce, en #8a8578 ailleurs » (ou `#7d7d7b`) |
| la même | avec la correction | 0/1 : un cas, « Titre (optionnel) » en italique. L'italique est celui de sa case (`DevisCompletClient.tsx:1647`, `italic`), dedans comme dehors : l'assertion était fausse, retirée ; la comparaison refuse un italique ajouté |
| la même | la même | 1/1, 23 cas |
| les 16 suites des écrans voisins (« Ce que chaque modification peut casser ailleurs ») | la même | 16/16 |
| la suite de l'encre, lecture par la toile | après la revue | 0/1 : « Titre (optionnel) » en `#8b8a87` sur la pièce, `#a2a19c` ailleurs, devis et facture (3 cas) |
| `--seulement "devis-facture-a-l-encre,devis-expire,geste-muet-page-vieillie,papier-facture,test-planning-e2e"` | avec la règle des titres | 5/5 |
| la suite de l'encre, `colors.muted` remis à la description | pour voir le cas neuf de la facture rougir | 0/1 : 4 cas, « Ex : Élagage… » et « Ex : dessouchage de la haie » en `#1c1c1a` sur la pièce |
| `npm run test:e2e -- --seulement "<18 motifs>"` : adresse-suggestions, case-du-prix-pleine, charte-suit-le-doigt, chartes-e2e, creer-son-compte, devis-expire, devis-facture-a-l-encre, devis-papier, devis-tva-et-main-d-oeuvre, entreprises-et-sous-traitance, envoi-client, feuille-envoi-lisible, fiche-client, geste-muet-page-vieillie, nouveau-chantier, papier-facture, planning, retour-fiche-client, rien-de-recouvert | l'état final | **19/19** (« 19/19 suites réussies. ») |
| `npx tsc --noEmit`, `eslint` des fichiers touchés | l'état final | 0 erreur |
| `test-chartes`, `test-chartes-lisibles`, `test-aucun-tiret`, `test-pas-de-pansement`, `test-pas-de-doublon`, `test-pas-de-code-mort`, `test-couches` | l'état final | 7/7 verts |
| la batterie | | **pas jouée**, sa consigne du 18 décembre |

**Ce que la lecture par la toile a appris du lot de l'encre.** Sa suite lisait
une couleur par ses chiffres : une couleur rendue en `oklab(…)` passait pour du
noir. Rejouée avec la toile, elle ne trouve aucun autre texte gris sur les
dix-sept écrans : le verdict de l'encre tient, mais il tenait en partie sur une
mesure aveugle à cette forme. Écrit aussi dans son document.

## La revue indépendante

Le skill `revue-des-oublis`, sur le diff avant ce document : sept trouvailles.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| le même défaut ailleurs : `git grep -nE "placeholder:\|::placeholder" -- src`, les `placeholder=` des routes de la pièce, `node_modules/tailwindcss/preflight.css:287-301` | 1. « Titre (optionnel) » ne retrouve pas son gris : son exemple suit la couleur de sa case, que la pièce passe à l'encre | **vrai, corrigé.** Lu `preflight.css:298-300` et `DevisCompletClient.tsx:1648` ; mesuré `#8b8a87` contre `#a2a19c` une fois la suite capable de lire `oklab` ; une règle pour les deux titres, lue sous `--atlas-exempleDoux` (`globals.css`, `titre-devis`) |
| la mémoire du dépôt : `node scripts/verifier-memoire.mjs` | 2. `docs/lot-exemples-pales.md` absent, six renvois dans le vide | **vrai**, le document n'était pas encore écrit : c'est celui-ci ; `node scripts/verifier-memoire.mjs` rejoué vert |
| les appelants et les écrans : `npm run niveau`, `git grep -n variablesCharte` | 3. rien n'écrivait ce qui a été joué ailleurs | **vrai, fait** : « Ce que chaque modification peut casser ailleurs » et « Les suites jouées » ; 16 puis 19 suites voisines, lancées par `npm run test:e2e -- --seulement "<motifs>"` |
| une liste sans sa commande : les `.md` du diff | 4. la liste des endroits où un exemple prend son gris, sans commande | **vrai, fait** : « Les inventaires », chaque liste avec sa commande ; lu `git diff --name-only origin/main -- '*.md'` |
| le montage de la suite : `sed -n '222,250p' scripts/test-devis-facture-a-l-encre-e2e.ts` | 5. l'exemple de la description n'était jamais mesuré sur la facture | **vrai, corrigé** : une ligne vide sur la facture B, et un cas par écran ; vu rouge en remettant `colors.muted` (`DescriptionMiseEnForme.tsx:247`) |
| `git grep -nE "placeholder:\|::placeholder" -- src` | 6. quatre règles hors de la pièce lisent encore un nom que la pièce réécrit | **vrai, laissé avec sa raison** (« Les inventaires ») : `globals.css:1085`, `CompteClient.tsx:45`, `SectionDoubleVerification.tsx:140`, `OutilsDuTexte.tsx:299`, aucun sous un gabarit de `PieceALEncre` (`grep -rn "PieceALEncre" src/app --include=layout.tsx`) |
| `sed -n '18p' TODO.md` | 7. une ligne de `TODO.md` disait encore « à l'encre, en italique » | **vrai, corrigé** : `grep -n "revenu au gris le 18 décembre" TODO.md` |
| ce qu'elle n'a pas pu vérifier | pourquoi la suite n'avait pas vu le titre ; ce qu'il voit sur son iPhone ; le rouge puis le vert ; qu'aucune batterie n'a tourné | **le premier, joué** : la suite lisait les chiffres d'`oklab(0.27 …)` comme du rgb, donc du noir des deux côtés ; corrigé par la toile (`scripts/test-devis-facture-a-l-encre-e2e.ts:98`), puis rouge (3 cas), puis vert. **Le rouge et le vert** : les journaux de « Les suites jouées ». **La batterie** : `node scripts/verrou-batterie.mjs etat`. **Son iPhone : pas vérifié** ; Safari 17 et plus applique `color-mix` comme Chromium, un Safari plus ancien garde son propre gris pour les autres exemples |

## Ce qui reste ouvert

| | Qui |
|---|---|
| la batterie (niveau 3) | lui, son « oui » |
| ce qu'il voit sur son téléphone | lui, une fois sur `main` |
| un exemple neuf sur la pièce, dans une case écrite en `inkSoft` ou `muted` sans règle à elle, prendrait la moitié de l'encre : la suite le refuse s'il est sur l'un des dix-sept écrans ouverts, pas dans une feuille fermée | dit ici, et dans `HANDOVER.md` |

## La mesure

- trouvé par la revue : 7
- trouvé par le patron après livraison : 0
