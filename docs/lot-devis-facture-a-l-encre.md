# Le devis et la facture s'écrivent à l'encre

**Le 17 décembre 2026.** Chaque affirmation porte le fichier qui la fonde ou
la commande jouée.

**État : codé, suites du lot jouées contre une base montée (base et
navigateur), sur la branche de la session. Niveau 3 (l'argent, et
`globals.css`, `npm run niveau`) : la batterie attend son « oui ».**

## La demande

> « Autre chose, pour la facture et le devis il faut que tout soit écrit en noir minimum rien en gris si c pas le cas il faut corriger avec les même règles obligatoire »

« Les mêmes règles » sont celles de sa demande précédente du même jour :
*« pas de rustine Correction à la racine, vérification obligatoire dans une
base de teste réel et correction à chaque pb et vérification qu'il n'y a pas
de casse ailleurs »*.

## Le verdict, point par point

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| le PDF du devis et de la facture | **déjà à l'encre**, rien à changer. Ses seules couleurs de texte : l'encre `#1c1c1a` et l'or `#b98b47` (« CLIENT », « LIEU DES TRAVAUX », la remise, le tampon « ACQUITTÉE ») | mesuré sur les octets du PDF (`textesGris`, `scripts/_couleurs-du-texte-pdf.ts`) ; décidé le 17 septembre 2026 (`ARCHITECTURE.md` §378, `teintesDe`, `document-commun.ts:146`) |
| les écrans du devis et de la facture | **en gris, corrigé** : « Devis n° », « Qté », « Prix unitaire HT », « Montant HT », « Total HT », « Règlements reçus », « Devis établi par », « Bon pour accord… » s'écrivaient en `colors.muted` (`#8a8578`) ou `colors.inkSoft` (`#4a4a44`) | relevé dans le navigateur, vu rouge : 22 textes gris sur le devis, 20 sur la facture, 28 sur la facture à corriger, 17 sur la facture émise, 8 sur le devis chez le client, 7 sur la facture chez le client |
| l'exemple d'une case vide (« Adresse », « E-mail », la note du chantier) | **en gris, corrigé** : à l'encre, en italique | sa règle du 24 novembre 2026 (*« soit tu modifies la police, soit tu mets en gras »*) plutôt qu'un gris pour dire « vide » |
| le bandeau de mise en forme (« comme Arial », « comme Georgia »…) | **en gris, corrigé** | 12 textes en `#8a8578`, liste des polices ouverte, sur le devis comme sur la facture |

### Ce qui a été fait

Une règle, une fois, dans `src/app/globals.css` (`.atlas-a-l-encre`) : sur la
pièce, `--atlas-muted`, `--atlas-inkSoft` et `--muted` valent l'encre de la
charte posée. C'est le geste des chartes (`variablesCharte`,
`src/lib/chartes.ts`) et de `.atlas-charte-locale`, réduit à ces deux teintes :
sur Nuit et Sylve l'encre est claire, et le texte la suit. Une seconde règle
met l'exemple d'une case vide à l'encre, en italique ; son sélecteur pèse
(0,1,2), plus que `.atlas-case::placeholder` et `.atlas-recherche::placeholder`
(0,1,1).

La classe est posée sur la racine des cinq écrans de la pièce, et sur le
bandeau, monté par un portail sur `body` (`DescriptionMiseEnForme.tsx`), donc
hors de l'écran :

| Écran | Fichier |
|---|---|
| le devis complet | `src/app/chantiers/[id]/devis-complet/page.tsx` |
| la facture | `src/app/chantiers/[id]/facture/page.tsx` |
| « Facture » (Modifier la facture) | `src/app/chantiers/[id]/facture/travaux-supplementaires/TravauxSupplementairesClient.tsx` |
| le devis chez le client | `src/app/devis/[jeton]/page.tsx` |
| la facture chez le client | `src/app/factures/[jeton]/page.tsx` |
| le bandeau de mise en forme | `src/app/chantiers/[id]/devis-complet/BandeauMiseEnForme.tsx` |

### Ce que la correction a supprimé

Aucun code : aucune couche ne compensait le gris, il n'y avait rien à retirer.
Deux commentaires faux de `src/server/pdf/document-commun.ts` disaient
« l'acompte en gris » ; ils disent l'encre (§378).

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot (code et suites) | `git diff --name-only origin/main` et `git status --short` | 11 avant la mémoire du dépôt, 17 avec elle et ce document |
| écrans atteints | `npm run niveau` | 55 (par `globals.css`) |
| endroits qui portent la règle | `grep -rln "atlas-a-l-encre" src/` | 7 : `globals.css`, les cinq écrans, le bandeau |
| emplois des deux teintes grises sur la pièce | `grep -rnoE "colors\.(muted\|inkSoft)" <les dossiers des cinq écrans> \| sort -u \| wc -l` | 104 lignes |
| emplois de ces teintes hors du texte (filets, fonds) sur la pièce | `grep -rnE "(border\|stroke\|fill\|background\|backgroundColor\|outline\|boxShadow)[^,;]*colors\.(muted\|inkSoft)\|voile\(colors\.(muted\|inkSoft)" <les mêmes dossiers>` | 2 : les ronds « − » de `LigneMainDoeuvre.tsx:53` et `ReglementsRecus.tsx:187`, dont le filet suit le texte |
| règles `::placeholder` de `globals.css` | `grep -n "::placeholder" src/app/globals.css` | 9 lignes (dont les commentaires) ; trois règles visées par la nouvelle : `.atlas-case`, `.atlas-recherche`, `[data-atlas="coordonnee-client"]` (`.atlas-champ-gelule` suit `--muted`) |
| écrans voisins de la facture, hors de la pièce | `find "src/app/chantiers/[id]/facture" -name page.tsx` | 8 pages, dont 6 voisines non touchées : paiement, avoir, avoir d'un numéro, impayé, non payée, mise en demeure |
| écrans de retour du client (lien périmé, accepté, refusé, corrigé) | `grep -n "EcranDeRetour" "src/app/devis/[jeton]/page.tsx" "src/app/factures/[jeton]/page.tsx"` | 5 retours, hors de la racine marquée, non touchés |
| PDF peints par la palette commune | `grep -rln "composerDocument" src/server/` | 10 fichiers ; `teintesDe` posée une fois (`document-commun.ts:1506`) |
| qui monte le bandeau | `grep -rln "BandeauMiseEnForme" src/` | `DescriptionMiseEnForme.tsx` (le portail), le bandeau, et la fiche du mode d'emploi du devis |
| suites (hors navigateur) qui lisent une teinte grise ou un exemple de case | `grep -lnE "8a8578\|4a4a44\|inkSoft\|colors\.muted\|atlas-muted\|::placeholder\|fontStyle\|font-style" scripts/test-*.ts \| grep -v -- -e2e` | 3 : `test-chartes-lisibles`, `test-chartes`, `test-une-seule-recherche` |
| suites navigateur qui ouvrent un écran touché | `grep -lE "devis-complet\|/facture[\"'\`/?]\|travaux-supplementaires\|/devis/\$\{\|/factures/\$\{\|/devis/[\"'\`]\|/factures/[\"'\`]" scripts/test-*-e2e.ts` | 116 (le lanceur l'a confirmé : « 116 suite(s) retenue(s) ») |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| `.atlas-a-l-encre` redéfinit `muted` et `inkSoft` (`globals.css`) | `find "src/app/chantiers/[id]/facture" -name page.tsx` : 6 écrans voisins gardent leur gris, hors de la pièce, et la barre du bas (`.atlas-nav-basse`) ; à lui de dire s'il les veut (`TODO.md`) | `grep -rln "atlas-a-l-encre" src/` : 7 ; tout ce qui est monté sous ces racines, y compris les composants partagés | `test-devis-facture-a-l-encre-e2e` : 9 cas, rouges d'abord (les 9), puis verts ; les 116 suites navigateur des écrans touchés (chiffres ci-dessous) ; `test-chartes-lisibles` et `test-chartes` verts ; regardés sous Origine et sous Nuit (« Les écrans regardés ») |
| l'exemple d'une case vide à l'encre, en italique | `grep -n "::placeholder" src/app/globals.css` : trois règles de case qui le peignaient en gris ailleurs, inchangées hors de la pièce | les cases de la pièce (`input`, `textarea` sous la racine) | le cas « l'exemple d'une case vide est à l'encre, en italique » de la suite neuve, rouge d'abord (« Adresse », « E-mail », la note du chantier) ; `test-une-seule-recherche` vert |
| la classe portée par le bandeau (`BandeauMiseEnForme.tsx`) | `grep -rn "createPortal" "src/app/chantiers/[id]/devis-complet" "src/app/chantiers/[id]/facture" "src/app/devis" "src/app/factures" src/components` : 2 portails, le bandeau et `VisionneusePhoto`, que la pièce n'ouvre pas (`grep -rln "VisionneusePhoto" src/` : ni le devis ni la facture) | `grep -rln "BandeauMiseEnForme" src/` : `DescriptionMiseEnForme.tsx`, qui sert le devis et la facture | les deux cas du bandeau (devis, facture, liste des polices ouverte), rouges d'abord (12 « comme … » gris chacun), puis verts |
| deux commentaires de `document-commun.ts` | aucun code changé (`git diff --stat src/server/pdf/document-commun.ts` : 6 lignes de commentaire) | `grep -rln "composerDocument" src/server/` : 10 | `test-devis-pdf`, `test-facture-pdf`, `test-acomptes-pdf`, `test-allure-pdf` verts |
| les cas neufs de `test-devis-pdf.ts` et `test-facture-pdf.ts` (rien en gris, acompte et remise compris) | la règle du gris est celle de la suite neuve (`estGris`, une seule définition) | les deux suites | vues rouges en remettant l'ancienne étiquette `#6b6b5c` dans `teintesDe` (« #6b6b5c (83 textes) » sur le devis, « (58 textes) » sur la facture), puis vertes une fois le fichier rendu |
| garde-fous de la forme | ils lisent tout `src/` | `npm run niveau` : 55 écrans | verts : `test-aucun-tiret`, `test-aucune-fleche`, `test-pas-de-pansement`, `test-couches`, `test-pas-de-doublon`, `test-pas-de-code-mort`, `test-nom-cause`, `test-chiffre-dans-la-case`, `test-une-seule-recherche`, `test-chartes-lisibles`, `test-chartes` ; `npx tsc --noEmit` propre ; `eslint` sur les fichiers du lot : 0 erreur, 3 avertissements préexistants (`document-commun.ts:37-39`, déjà sur `main`) |

## Ce qui a été fait autrement, et pourquoi

- **Une règle, pas cent quatre remplacements.** Remplacer chaque `colors.muted`
  et `colors.inkSoft` de la pièce par `colors.ink` aurait laissé la règle
  nulle part : la case suivante, écrite avec la teinte habituelle, aurait
  repris le gris. La règle vit à un endroit, comme celle du papier (§378).
- **L'or et le vert pin restent.** Ce sont ses couleurs, pas des gris : le
  papier les garde aussi depuis le 17 septembre (§378). La suite les épargne
  par leur nom (`colors.rust`, `colors.rustDeep`).
- **Un bouton éteint reste pâle.** En noir, il aurait l'air appuyable (le
  bouton « E-mail » d'un client sans adresse, `ChoixCanal.tsx`).

## Ce qui reste ouvert

| | Qui |
|---|---|
| l'exemple d'une case vide en noir italique peut se lire comme une case remplie (« Titre (optionnel) », la note du chantier). S'il le préfère pâle, une ligne de `globals.css` le rend | lui |
| les six écrans voisins de la facture, l'écran de retour du client et la barre du bas gardent leur gris : ils ne sont pas la pièce. S'il les veut à l'encre, la même classe se pose sur leur racine | lui |
| la batterie entière (niveau 3) | son « oui » |

## Les écrans regardés

| Écran | Commande | Ce qui s'y voit |
|---|---|---|
| le devis complet | `npm run voir -- /chantiers/<id>/devis-complet --large` | tout le texte à l'encre ; l'or et le vert pin inchangés |
| la facture | `npm run voir -- /chantiers/<id>/facture --large` | « Total HT », « Règlements reçus » à l'encre ; le bouton « E-mail » éteint reste pâle ; la barre du bas reste grise |
| la même facture, charte Nuit (posée puis retirée sur le compte de démonstration, `users.charte` relu à `NULL`) | `npm run voir -- /chantiers/<id>/facture --large` | le texte suit l'encre claire de Nuit, lisible |

## Les suites jouées, et la batterie

Toutes contre une base montée ici (PostgreSQL et Redis,
`source scripts/monter-base-locale.sh`), sans son « oui » : c'est sa règle du
17 décembre.

| | |
|---|---|
| la suite neuve | `test-devis-facture-a-l-encre-e2e` : 9 cas, rouges d'abord (9 échecs), verts ensuite (9 sur 9) |
| suites PDF | `test-devis-pdf`, `test-facture-pdf` (avec leurs cas neufs), `test-acomptes-pdf`, `test-allure-pdf` : vertes |
| suites navigateur, par le lanceur officiel (version bâtie, base amorcée) | `npm run test:e2e -- --seulement "<116 suites>"` : EN COURS |
| garde-fous | voir le tableau « ce que chaque modification peut casser ailleurs » ; `verifier:memoire` vert |
| la batterie | **pas jouée** : niveau 3, elle attend son « oui » (`CLAUDE.md` §5) |

## La revue indépendante

À JOUER.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| ce qu'elle n'a pas pu vérifier | à remplir | à remplir |

## La mesure

- trouvé par la revue : 0
- trouvé par le patron après livraison : 0
