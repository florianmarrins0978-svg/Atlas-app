# Le devis et la facture s'écrivent à l'encre

**Le 17 décembre 2026.** Chaque affirmation porte le fichier qui la fonde ou
la commande jouée.

**État : codé, suites du lot jouées contre une base montée (base et
navigateur). Niveau 3 (l'argent, et `globals.css`, `npm run niveau`). Son
« oui » du 18 décembre (*« Une fois que toutes les corrections ont été faites,
testées et approuvées, tu peux lancer la batterie »*) : la batterie se joue
sur une vague, ce lot et celui du glisser (`docs/lot-facture-comme-le-devis.md`)
posés ensemble sur `main` à jour. Jouée une première fois : un rouge que
`main` n'avait pas, une course de la suite elle-même, mesurée sur `main` aussi
et corrigée dans la suite ; puis rejouée (« Les suites jouées »).**

**Revu le 18 décembre, après livraison, sur sa réponse :** l'exemple d'une
case vide reste pâle (*« Oui ils doivent rester pâle »*). Ce document dit ce
qui a été livré le 17 ; le retour au gris est un lot à part,
`docs/lot-exemples-pales.md`. Ce lot-là a appris que la suite de l'encre
lisait une couleur par ses chiffres et prenait une couleur rendue en
`oklab(…)` pour du noir : rejouée en peignant chaque couleur sur une toile
d'un pixel, elle n'a trouvé aucun autre gris que l'exemple du titre.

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
| le devis à écrire, la facture, « Facture » (Modifier), le devis et la facture chez le client | **en gris, corrigé** : « Devis n° », « Qté », « Prix unitaire HT », « Total HT », « Règlements reçus », « Devis établi par », « Bon pour accord… » s'écrivaient en `colors.muted` (`#8a8578`) ou `colors.inkSoft` (`#4a4a44`) | relevé dans le navigateur, vu rouge : 22, 20, 28, 17, 8 et 7 textes gris |
| le devis parti, et les écrans de la facture (paiement, avoir, impayé, non payée) | **en gris, corrigé** (trouvé par la revue) | vu rouge : 3, 11, 8, 3, 5 textes gris (« Devis nº », « Le client choisit sa date… ») |
| la mise en demeure, un avoir fait | **en gris, corrigé** par le même gabarit | dans le code : un `colors.muted` ou `inkSoft` chacun (`grep -cE 'colors\.(muted\|inkSoft)'`) ; dans la suite, entrés après le gabarit, donc pas vus rouges eux-mêmes : c'est la même boucle, vue rouge sur sept écrans de la facture et du devis |
| les prix du devis (l'écran « Prix ») | **en gris, corrigé** (trouvé par la seconde revue) | vu rouge : 6 textes gris (« Total », « Proposition », « Détail »…) |
| le calendrier que le client ouvre pour proposer une autre date | **en gris, corrigé** (trouvé par la seconde revue) : ses initiales et la phrase des jours barrés s'écrivaient par opacité, hors d'atteinte de la règle | vu rouge : 8 textes (« L » … « D » en `#93928f`, « Les jours barrés ne peuvent pas accueillir votre chantier. » en `#7e7d79`) |
| le lien périmé du devis et de la facture (l'écran de retour du client) | **en gris, corrigé** (trouvé par la revue) | vu rouge : « Contactez votre artisan… » en `#4a4a44` |
| l'aperçu du PDF de la pièce | **en gris, corrigé** (trouvé par la revue) | vu rouge : « Déjà en haut d'une page. » en `#4a4a44`, une ligne touchée |
| la miniature du devis dans les Réglages | **en gris, corrigé** (trouvé par la revue) | vu rouge : « Adresse, SIRET, téléphone » et « n° » en encre douce, quand le papier les écrit à l'encre |
| l'exemple d'une case vide (« Adresse », « E-mail », la note du chantier, et celui de la description, « Ex : Élagage d'un tilleul… ») | **en gris, corrigé** : à l'encre, en italique ; celui de la description était à l'encre mais droit (trouvé par la seconde revue) | sa règle du 24 novembre 2026 (*« soit tu modifies la police, soit tu mets en gras »*) plutôt qu'un gris pour dire « vide » |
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

La classe se pose **au gabarit de la route**, par un composant,
`PieceALEncre` (`src/components/atlas/PieceALEncre.tsx`, une boîte
`display: contents` qui ne compte pas dans la mise en page). Un écran neuf
sous ces routes est à l'encre sans rien faire.

| Où | Fichier |
|---|---|
| le devis à écrire | `src/app/chantiers/[id]/devis-complet/layout.tsx` |
| les prix du devis | `src/app/chantiers/[id]/prix/layout.tsx` |
| le devis parti | `src/app/chantiers/[id]/export/layout.tsx` |
| la facture et ses sept écrans (Modifier, paiement, avoir, un avoir fait, impayé, non payée, mise en demeure) | `src/app/chantiers/[id]/facture/layout.tsx` |
| le devis chez le client, retours et lien périmé compris | `src/app/devis/[jeton]/layout.tsx` |
| la facture chez le client, retours et lien périmé compris | `src/app/factures/[jeton]/layout.tsx` |
| le bandeau de mise en forme, monté par un portail sur `body` | `src/app/chantiers/[id]/devis-complet/DescriptionMiseEnForme.tsx` |
| l'aperçu du PDF, quand il montre un devis, une facture ou un avoir de l'artisan (pas un devis reçu d'un fournisseur) | `src/app/documents/pdf/page.tsx`, qui lit `estLePapierDeLaPiece` (`src/lib/visionneuse-pdf.ts`) |

La miniature des Réglages écrit ses coordonnées, son numéro et le trait qui
tient la place d'un montant à l'encre, comme le papier
(`src/app/reglages/documents/pieces.tsx`, `encre` au lieu de `encreDouce` ;
l'encre douce reste au filet sous chaque ligne, que le papier trace aussi en
clair, `traitClair`).

Un gris s'écrit par sa teinte, jamais par une opacité : le calendrier du
client (`src/components/atlas/Calendrier.tsx`) passe ses initiales et sa
phrase de `opacity-45` et `opacity-55` à `colors.muted`, que la règle reprend.
Ailleurs (les dates du mois d'un contrat, `ValiderLesDates.tsx`), elles
restent un gris doux.

L'exemple de la description n'est pas un `::placeholder` (la case est mise en
forme) : il porte `data-atlas="exemple-de-la-description"`
(`DescriptionMiseEnForme.tsx`), et la règle des exemples le nomme à côté des
`::placeholder`.

### Ce que la correction a supprimé

| Supprimé | Pourquoi |
|---|---|
| la classe posée à la racine de cinq écrans (`devis-complet/page.tsx`, `facture/page.tsx`, `TravauxSupplementairesClient.tsx`, `devis/[jeton]/page.tsx`, `factures/[jeton]/page.tsx`) et sur `BandeauMiseEnForme.tsx` | c'était la première version : une liste d'écrans tenue à la main, qui avait déjà oublié le devis parti, six écrans de la facture et l'écran de retour du client. Le gabarit la remplace ; ces six fichiers sont revenus à leur état de `main` (`git diff origin/main --stat` sur eux : vide) |
| `opacity-45` et `opacity-55` du calendrier (`Calendrier.tsx`) | un gris par opacité échappe à toute règle de teinte ; la teinte `muted` les remplace |
| deux commentaires de `src/server/pdf/document-commun.ts` (« l'acompte en gris ») | faux depuis le §378 ; ils disent l'encre |
| dans `scripts/test-devis-ouvert-suit-la-base-e2e.ts` (trouvé par la batterie de la vague, puis par sa relecture) : la lecture à l'instant de la case « Téléphone du client », et la pause fixe de 500 ms (avec un `networkidle` qui ne fait rien sur une page déjà chargée, Playwright `types.d.ts:5437`) au bout de `unGesteSurLeDevis` | la lecture rougissait sans défaut, la pause cachait la même course dans les cas 2 et 3. Toute lecture de l'écran passe par l'attente bornée du même fichier (`quand`), à deux secondes (`surLEcran`) : aucune seconde attente écrite |

Aucun code ne compensait le gris : il n'y avait pas de couche à retirer.

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot | `git diff --name-only origin/main...HEAD` (après le commit) | 24, plus la page `docs/lot-devis-facture-a-l-encre.html` |
| écrans atteints | `npm run niveau` | 55 (par `globals.css`) ; niveau 3, « l'argent » |
| écrans sous les gabarits | `find "src/app/chantiers/[id]/devis-complet" "src/app/chantiers/[id]/prix" "src/app/chantiers/[id]/export" "src/app/chantiers/[id]/facture" "src/app/devis/[jeton]" "src/app/factures/[jeton]" -name page.tsx \| wc -l` | 13 |
| routes dont le chemin nomme le devis ou la facture | `find src/app -path "*devis*" -name page.tsx` ; `find src/app -path "*factur*" -name page.tsx` | 12 (2 et 10) : toutes sous les gabarits, sauf `reglages/facture-electronique` (la facture électronique, pas la pièce). L'écran « Prix » ne se trouve pas ainsi (la seconde revue l'a trouvé par ses liens, `src/lib/chantier-etat.ts:325`) |
| qui porte la règle | `grep -rln "atlas-a-l-encre" src/` | 2 : `globals.css`, `PieceALEncre.tsx` |
| qui monte `PieceALEncre` | `grep -rln "PieceALEncre" src/` | 11 : les six gabarits, `DescriptionMiseEnForme.tsx`, `documents/pdf/page.tsx`, et trois qui le nomment en commentaire (`globals.css`, `visionneuse-pdf.ts`, le composant) |
| emplois des deux teintes grises dans les routes de la pièce | `git grep -nE "colors\.(muted\|inkSoft)" origin/main -- ':(literal)src/app/chantiers/[id]/devis-complet' ':(literal)src/app/chantiers/[id]/prix' ':(literal)src/app/chantiers/[id]/export' ':(literal)src/app/chantiers/[id]/facture' ':(literal)src/app/devis/[jeton]' ':(literal)src/app/factures/[jeton]' \| wc -l` | 161 lignes dans 38 fichiers (`git grep -l`, mêmes chemins) ; 82 `inkSoft`, 82 `muted` |
| composants partagés qui écrivent une teinte grise | `grep -rlE "colors\.(muted\|inkSoft)" src/components \| wc -l` | 49 ; ceux que la pièce monte passent à l'encre sous le gabarit, les autres écrans n'en voient rien |
| gris par opacité dans les routes de la pièce et `documents/pdf` | `grep -rnE "opacity-[0-9]+\|opacity: ?0?\.[0-9]" <les six routes> src/app/documents/pdf \| grep -v "disabled:opacity"` | 3, aucun sur un texte : un chevron d'icône du bandeau (`BandeauMiseEnForme.tsx:823`), deux cases invisibles (`opacity-0`, `FactureClient.tsx:816, 870`) |
| gris par opacité dans les composants que la pièce monte | les imports `@/components/…` des six routes (`grep -rhoE "from \"@/components/[^\"]+\""`, 47 fichiers), puis le même `grep` sur chacun | 5, tous dans `Calendrier.tsx` (lignes de `origin/main`) : 117 et 183 sur un texte (corrigés, aujourd'hui 121 et 187, par la teinte), 157, 164, 166 sur les jours hors du mois, occupés ou hors fenêtre (des boutons éteints, laissés ; aujourd'hui 161, 168, 170) |
| texte coloré par un voile, mêmes lieux | `grep -nE "color: ?voile\(\|\? voile\(colors\.ink"` | 2 sur un texte (la troisième, `MoisCharge.tsx:676`, est un fond) : `MoisCharge.tsx:486` (initiales du samedi et du dimanche), `:725` (jours passés et de fin de semaine) : un état du jour, laissé et dit (`TODO.md`) |
| exemples de case vide qui ne sont pas un `::placeholder` | `grep -rnB3 "{placeholder}" <les six routes> src/components` | 1 : `DescriptionMiseEnForme.tsx`, corrigé |
| portails qui sortent de la pièce | `grep -rln "createPortal" <les cinq routes> src/components src/app/documents/pdf` | 3 : le bandeau (enveloppé), `VisionneusePdf.tsx` (ses portails visent les pages du document, `f.avant`, sous l'écran enveloppé), `VisionneusePhoto` (la pièce ne l'ouvre pas : `grep -rln "VisionneusePhoto" src/`) |
| ce qui est rendu au-dessus des gabarits | `ls "src/app/chantiers/[id]/"` ; `find src/app/devis src/app/factures -name loading.tsx` (vide) ; `src/app/layout.tsx` | 4 : `src/app/chantiers/[id]/loading.tsx` et `error.tsx`, `src/app/loading.tsx` (l'attente des pages du client), la barre du bas (`CadreApplication`, gabarit racine) |
| les états de la page du client | `grep -n "EcranDeRetour" "src/app/devis/[jeton]/page.tsx" "src/app/factures/[jeton]/page.tsx"` | 5 retours (périmé, accepté, refusé, corrigé ; périmé pour la facture), tous par `EcranDeRetour`, dont les deux gris sont des `inkSoft` (`LettreDuClient.tsx:129, 134`) |
| qui emploie la miniature `Feuille` des Réglages | `grep -rn "Feuille } from \"../pieces\"" src` | 1 : `reglages/documents/allure/AllureClient.tsx` |
| qui emploie `estLePapierDeLaPiece` | `grep -rln "estLePapierDeLaPiece" src scripts` | 2 qui l'appellent, `documents/pdf/page.tsx` et `test-visionneuse-pdf.ts`, plus `visionneuse-pdf.ts` qui la pose |
| règles `::placeholder` de `globals.css` | `grep -n "::placeholder" src/app/globals.css \| grep -vE "^[0-9]+: \*"` | 4 règles (5 sélecteurs), dont la nouvelle ; elle passe devant `.atlas-case` et `.atlas-recherche, [data-atlas="coordonnee-client"]`, et `.atlas-champ-gelule` suit `--muted` |
| PDF peints par la palette commune | `grep -rln "composerDocument" src/server/` | 10 fichiers ; `teintesDe` posée une fois (`document-commun.ts:1506`) |
| suites navigateur qui ouvrent un écran touché, première passe | `grep -lE "devis-complet\|/facture[\"'\`/?]\|travaux-supplementaires\|/devis/\$\{\|/factures/\$\{\|/devis/[\"'\`]\|/factures/[\"'\`]\|/chantiers/[^\"'\`]*/export\|\}/export\|/documents/pdf\|adresseDeLaVisionneuse\|visionneuseDe\|reglages/documents" scripts/test-*-e2e.ts` | 122 (le lanceur l'a confirmé : « 122 suite(s) retenue(s) ») |
| suites qui lisent l'écran après le « appliqué » de l'assistant | `grep -rln ", appliqué" scripts/*-e2e.ts` | 4 : `test-ia-03-e2e` et `test-ia-04-e2e` ouvrent un autre écran (`page.goto`, rendu neuf du serveur) ; `test-ligne-perdue-par-chaque-porte-e2e` lit l'écran après un geste et 800 ms (`uneTvaADix`) ; seule `test-devis-ouvert-suit-la-base-e2e` le lisait à l'instant. Dans cette suite, la relecture en a trouvé deux autres, après `unGesteSurLeDevis` (cas 2 et 3), tenues par une pause fixe |
| lectures d'écran juste après un geste, dans toutes les suites navigateur | `grep -n -B1 -E "\.(inputValue\|textContent\|innerText\|isVisible)\(" scripts/*-e2e.ts \| grep -E "^\S+-[0-9]+-.*\.(click\|press\|fill\|type\|check\|uncheck\|selectOption)\(" \| wc -l` | 63 ; quatre regardées par la relecture (`test-verification-comptable`, `arrosage`, `dossiers-comptables`, `pour-mon-comptable`) : des états de l'écran, sans rendu du serveur. Les autres : pas vérifié, inscrit dans `TODO.md` |
| `waitForLoadState("networkidle")` après un geste dans une page déjà chargée | `grep -o 'waitForLoadState("networkidle")' scripts/*-e2e.ts \| wc -l` | 53 dans 37 suites (54 avant ce correctif) : pas trié, inscrit dans `TODO.md` |
| suites navigateur qui ouvrent un écran retouché par la seconde passe | `grep -lE "/prix[\"'\`/?]\|contrat/dates\|/devis/\$\{\|/devis/[\"'\`]\|reglages/documents\|travaux-supplementaires\|data-fs-zone\|Description [0-9]\|Ex : Élagage\|devis-complet" scripts/test-*-e2e.ts` | 124 (« 124 suite(s) retenue(s) ») |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| `.atlas-a-l-encre` redéfinit `muted` et `inkSoft` (`globals.css`) | `grep -rln "atlas-a-l-encre" src/` : la règle n'est posée que par `PieceALEncre` | `npm run niveau` : 55 écrans (par `globals.css`) ; sous les six gabarits, les composants partagés aussi (`grep -rlE "colors\.(muted\|inkSoft)" src/components \| wc -l` : 49 écrivent une teinte grise) | `npm run test:e2e -- --seulement "devis-facture-a-l-encre"` (23 cas) ; les 122 puis 124 suites navigateur des écrans touchés ; `npx tsx scripts/test-chartes-lisibles.ts`, `test-chartes` |
| `PieceALEncre` et les six `layout.tsx` | `find src/app -path "*devis*" -name page.tsx` et la facture : aucune route de la pièce hors des gabarits | `find <les six routes> -name page.tsx \| wc -l` : les 13 écrans des six routes, leurs `loading` et `error` de segment (`export/loading.tsx`, `export/error.tsx`) | la construction de la version bâtie l'accepte (`npm run test:e2e` bâtit avant de servir) ; `npm run test:e2e -- --seulement "devis-facture-a-l-encre"` : les dix-sept écrans de la suite, un par un, avec une adresse qui y mène vraiment (la suite refuse un renvoi) |
| le portail du bandeau enveloppé (`DescriptionMiseEnForme.tsx`) | les deux autres portails, lus : ni l'un ni l'autre ne sort de la pièce sur `body` | `grep -rln "DescriptionMiseEnForme" src/` : le devis et la facture | les deux cas du bandeau (devis, facture, liste des polices ouverte) ; `test-glisser-une-ligne-e2e`, `test-detail-sous-la-ligne-e2e`, `test-ligne-ouverte-*` dans les 122 |
| le gabarit de l'écran « Prix » | `find src/app/chantiers -name layout.tsx` : les autres écrans qui mènent au devis sont sous un gabarit (inventaire « écrans sous les gabarits ») | `grep -rn "/prix" src/lib/chantier-etat.ts "src/app/chantiers/[id]/informations" "src/app/chantiers/[id]/export"` : ses trois portes, `chantier-etat.ts:325`, `InformationsClient.tsx:145`, `EnvoiAuClient.tsx:573` (la quatrième ligne est un import d'action) | le cas « les prix du devis » (rouge d'abord : 6 textes) ; `test-prix-e2e`, `test-case-du-prix-e2e`, `test-grille-prix-e2e` dans les 124 |
| le calendrier par sa teinte (`Calendrier.tsx`) | `grep -nE "opacity-[0-9]+\|opacity: ?0?\.[0-9]"` sur les composants que la pièce monte : plus aucun texte gris par opacité sous la pièce | `ValiderLesDates.tsx` (dates du mois d'un contrat, hors de la pièce : le gris y reste, en teinte) et `devis/[jeton]/formulaire.tsx` | le cas « le calendrier du devis chez le client » (rouge d'abord : 8 textes) ; `test-pages-publiques-sans-navigation-e2e`, `test-envoi-client-e2e`, `test-suivi-devis-e2e` dans les 124 ; les dates d'un contrat : pas de suite qui ouvre leur calendrier, regardé (« Les écrans regardés ») |
| le repère de l'exemple de la description | `grep -rnB3 "{placeholder}" <les six routes> src/components` : un seul exemple posé hors d'une case | `grep -rln "DescriptionMiseEnForme" src/` : le devis et la facture | `npm run test:e2e -- --seulement "devis-facture-a-l-encre"`, le cas « l'exemple d'une case vide… » (rouge d'abord : l'exemple n'était pas relevé) ; les suites du devis et de la facture dans les 124 |
| `estLePapierDeLaPiece` et l'aperçu enveloppé | un devis REÇU (`/reglages/fournisseurs/devis/…/pdf`) et les autres documents ne sont pas la pièce : cas unitaires | `documents/pdf/page.tsx` seul | `test-visionneuse-pdf.ts` (rouge d'abord : « is not a function », puis vert) ; le cas « l'aperçu du devis, une ligne touchée » et « l'aperçu de la facture » ; `test-visionneuse-pdf-e2e`, `test-mise-en-page-apercu-e2e`, `test-zoom-du-document-e2e` dans les 122 |
| la miniature des Réglages à l'encre (`pieces.tsx`) | `encreDouce` reste aux filets (`pieces.tsx:441, 445`), où le papier trace aussi en douce | `AllureClient.tsx` seul | le cas « la miniature du devis dans les Réglages » (rouge d'abord : 2 textes) ; `test-allure-documents`, `test-allure-pdf` ; `test-allure-de-mes-devis-e2e` et `test-placer-mon-logo-e2e` dans les 122 |
| l'exemple d'une case vide à l'encre, en italique | `grep -n "::placeholder" src/app/globals.css` : trois règles de case, inchangées hors de la pièce | les cases de la pièce (`input`, `textarea` sous le gabarit) | le cas « l'exemple d'une case vide est à l'encre, en italique », rouge d'abord ; `test-une-seule-recherche` |
| deux commentaires de `document-commun.ts` | aucun code changé (`git diff --stat` : 6 lignes de commentaire) | `grep -rln "composerDocument" src/server/` : 10 | `test-devis-pdf`, `test-facture-pdf`, `test-acomptes-pdf`, `test-allure-pdf` |
| les cas neufs de `test-devis-pdf.ts` et `test-facture-pdf.ts` | la règle du gris est celle de `estGris`, une seule définition (`scripts/_couleurs-du-texte-pdf.ts`) | `grep -rln "_couleurs-du-texte-pdf" scripts/` : 5, les deux suites, `test-dossier-comptable-pdf`, `test-attestation-comptable` et la suite du lot (`estGris` n'a pas changé) | vues rouges en remettant l'ancienne étiquette `#6b6b5c` (83 textes sur le devis, 58 sur la facture), puis vertes |
| `test-devis-ouvert-suit-la-base-e2e` attend l'écran, deux secondes au plus (trouvé par la batterie de la vague, étendu par sa relecture) | `grep -rln ", appliqué" scripts/*-e2e.ts` : 4 suites, une seule lisait l'écran à l'instant ; dans la suite elle-même, les cas 2 et 3 tenus par une pause fixe, corrigés aussi ; ailleurs, 63 lectures après un geste, pas triées (inventaire) | une suite : personne ne l'importe (`grep -rn "import.*test-devis-ouvert-suit-la-base" scripts src \| wc -l` : 0) ; deux commentaires la nomment (`scripts/test-recaler-sur-la-base.ts:8`, `src/lib/recaler-sur-la-base.ts:13`), qui restent vrais | `npm run test:e2e -- --seulement "devis-ouvert-suit-la-base"` : rouge sur un écran figé (l'en-tête semé une fois, comme avant §720), puis vert deux fois sur le vrai code (« Les suites jouées ») ; `npx tsc --noEmit`, `eslint` du fichier : 0 erreur |
| garde-fous de la forme | ils lisent tout `src/` | `npm run niveau` : 55 écrans | `test-aucun-tiret`, `test-aucune-fleche`, `test-pas-de-pansement`, `test-couches`, `test-pas-de-doublon`, `test-pas-de-code-mort`, `test-nom-cause`, `test-chiffre-dans-la-case`, `test-une-seule-recherche`, `test-chartes-lisibles` ; `npx tsc --noEmit` ; `eslint` sur les fichiers du lot |

## Ce qui a été fait autrement, et pourquoi

- **Une règle, pas cent soixante-quatre remplacements** (82 `inkSoft` et 82 `muted`, inventaire ci-dessus). Remplacer chaque
  `colors.muted` et `colors.inkSoft` de la pièce par `colors.ink` aurait laissé
  la règle nulle part : la case suivante, écrite avec la teinte habituelle,
  aurait repris le gris. La règle vit à un endroit, comme celle du papier
  (§378).
- **Une vague, une batterie.** Ce lot et celui du glisser
  (`docs/lot-facture-comme-le-devis.md`) sont ses deux corrections du même
  soir sur la pièce (`CLAUDE.md` §6, l'exception de la vague) : la règle de
  l'encre couvre l'écran où vit le glissé, leur rencontre devait se mesurer de
  toute façon, et une heure de batterie est épargnée. Un rouge qui ne tient
  qu'à l'un des deux le fait sortir de la vague.
- **Au gabarit, pas à la racine des écrans.** La première version, posée écran
  par écran, a oublié trois choses que la revue a trouvées ; un gabarit couvre
  tout ce qui est rendu sous la route, et ce qui naîtra.
- **Un gris par sa teinte, pas par une opacité.** La règle ne reprend que des
  teintes ; remettre une seconde règle pour les opacités aurait noirci aussi
  les jours barrés et les boutons éteints, qui sont des états.
- **L'or et le vert pin restent.** Ce sont ses couleurs, pas des gris : le
  papier les garde aussi depuis le 17 septembre (§378). La suite les épargne
  par leur nom (`colors.rust`, `colors.rustDeep`).
- **Un bouton éteint reste pâle.** En noir, il aurait l'air appuyable (le
  bouton « E-mail » d'un client sans adresse, `ChoixCanal.tsx`).

## Ce qui reste ouvert

| | Qui |
|---|---|
| ~~l'exemple d'une case vide en noir italique peut se lire comme une case remplie~~. Sa réponse du 18 décembre : *« Oui ils doivent rester pâle »*. Rendu pâle dans son propre lot (`docs/lot-exemples-pales.md`) : il a fallu deux variables à lui, la pièce réécrit le gris que l'exemple lisait | tranché |
| la barre du bas reste grise : elle est la même sur tous les écrans | lui, sur une planche |
| la feuille d'envoi du devis (`MoisCharge.tsx:486, 725`) écrit pâles les initiales du samedi et du dimanche, et les jours passés et de fin de semaine : un état du jour, dans un composant partagé | lui, sur une planche |
| dans `ChoixCanal`, l'onglet actif ne se distingue plus que par son trait d'or | lui, à regarder |
| « Chargement… » de `src/app/chantiers/[id]/loading.tsx` et de `src/app/loading.tsx` (l'attente des pages du client), et l'écran d'erreur de `src/app/chantiers/[id]/error.tsx`, restent gris : ils sont au-dessus des gabarits, et d'une seconde | laissé |
| `test-message-sans-autre-date-e2e` rougit quand la date du lien tombe un 1er (« jusqu'au lundi 1er février 2027 ») : défaut du test, hors de ce lot (`TODO.md`) | une session, dans son lot |
| la batterie entière (niveau 3) | jouée sur la vague, son « oui » du 18 décembre (« Les suites jouées ») |

## Les écrans regardés

Sur la version construite du lot, servie comme le lanceur la sert, avec
`npm run voir -- <l'écran>` (la commande de `main`, qui refuse de
photographier un autre écran que celui demandé).

| Écran | Ce qu'on y voit |
|---|---|
| les prix du devis (`/chantiers/<id>/prix`) | « Total », « Somme des lignes du détail… », « Proposition », « Aucun prix proposable », « Voir le détail », « Relancer le calcul », « Détail » : à l'encre. Le bouton éteint « Préparer le devis » reste pâle, et la barre du bas grise (tous deux laissés, voir « Ce qui reste ouvert ») |
| un avoir fait (`/chantiers/<id>/facture/avoir/<avoirId>`) | « Avoir A2026-000001 de 40,00 € sur la facture… » à l'encre ; « Par e-mail », « Par WhatsApp » restent dans l'or |
| le devis chez le client (`/devis/<jeton>`) | tout à l'encre : le montant HT et la TVA, les dates proposées, « Vous pouvez vous rétracter… », « Votre accord est horodaté… » |
| la facture (`/chantiers/<id>/facture`) | à l'encre ; « Titre (optionnel) » en noir italique, la question laissée ouverte |
| le devis à écrire (`/chantiers/<id>/devis-complet`) | « DEVIS N° », « DATE », « VALIDITÉ », les coordonnées : à l'encre |
| le devis parti (`/chantiers/<id>/export`) | pas regardé à la main : le chantier de démonstration choisi renvoyait au devis à écrire, et `npm run voir` a refusé de photographier l'autre écran. La suite l'ouvre avec une adresse qui y mène vraiment, et le relève vert |
| le calendrier du client | pas regardé à la main : il ne s'ouvre qu'en touchant « Je propose », que `npm run voir` ne fait pas. La suite le touche et le relève : vu rouge (8 textes) puis vert |

## Les suites jouées, et la batterie

Toutes contre la base montée de la session (`source
scripts/monter-base-locale.sh`), les suites navigateur par le lanceur officiel
(`npm run test:e2e -- --seulement "<motifs>"`, qui bâtit puis sert la version
construite).

| Quoi | Commande | Résultat |
|---|---|---|
| la suite du lot, première version | `npm run test:e2e -- --seulement "devis-facture-a-l-encre"` | rouge sur l'ancien code (les nombres du verdict), puis 1/1, 20 cas verts |
| les suites des écrans touchés, première version | `npm run test:e2e -- --seulement "<les 122 motifs>"` | 121/122 ; le rouge, `test-message-sans-autre-date-e2e` : sa phrase attendue (`jusqu'au \S+ \d+ \S+`, `scripts/test-message-sans-autre-date-e2e.ts:171`) ne reconnaît pas « 1er », que la date du lien porte ce jour-là (« samedi 1er août », `src/lib/jour.ts:15`) : hors du lot, aucun des deux fichiers touché, inscrit dans `TODO.md` |
| la suite du lot après la seconde revue, sur l'ancien code | la même | 0/1 : trois cas rouges, « les prix du devis » (6 textes), « l'exemple d'une case vide » (non relevé), « le calendrier du devis chez le client » (8 textes) |
| la même, sur le code final | la même | 1/1, 23 cas verts (dix-sept écrans, la miniature, l'aperçu, l'exemple, le calendrier, le bandeau deux fois) |
| les suites des écrans retouchés, code final | `npm run test:e2e -- --seulement "<les 124 motifs>"` | 46 jouées, toutes vertes, puis arrêtées à la 47ᵉ : la batterie les rejoue toutes, sur les deux lots réunis (dernière ligne). Arrêter a évité une heure et demie de double mesure |
| la règle de l'aperçu | `npx tsx scripts/test-visionneuse-pdf.ts` | rouge d'abord (« is not a function »), puis « Tout est vert » |
| le papier | `npx tsx scripts/test-devis-pdf.ts`, `test-facture-pdf.ts`, `test-acomptes-pdf.ts`, `test-allure-pdf.ts` | verts ; les cas neufs vus rouges avec l'ancienne étiquette `#6b6b5c` (83 textes, 58) |
| les garde-fous | `npx tsx scripts/test-pas-de-doublon.ts`, `test-pas-de-code-mort`, `test-couches`, `test-aucun-tiret`, `test-aucune-fleche`, `test-pas-de-pansement`, `test-chartes-lisibles`, `test-chartes`, `test-une-seule-recherche`, `test-nom-cause`, `test-chiffre-dans-la-case`, `test-allure-documents`, `test-allure-pdf` | les treize verts sur le code final |
| les types, le style, la mémoire | `npx tsc --noEmit` ; `npx eslint <les fichiers du lot>` ; `node scripts/verifier-memoire.mjs` | 0 erreur ; 0 erreur ; « Mémoire du dépôt cohérente (8 fichiers vérifiés) » |
| la batterie entière, première fois | `npm run verifier:avant-livraison`, dans une vague avec le lot du glisser (`docs/lot-facture-comme-le-devis.md`), posée sur `main` (`ee613e3bc`) | toutes les étapes vertes (types, style, construction, mémoire, suites base, données de démonstration, connexion derrière un proxy) sauf les suites navigateur : 256/258, dont la suite du lot (23 cas verts) |
| les deux rouges, rejoués sur `main` | `npx tsx scripts/verifier-rouge-prealable.ts` | `test-message-sans-autre-date-e2e` : rouge des deux côtés, « ce lot n'en est pas la cause » (le « 1er », plus haut). `test-devis-ouvert-suit-la-base-e2e` : « verte sur main, rouge ici : c'est ce lot », le cas « le téléphone du client corrigé par l'assistant », « à l'écran, le téléphone du client est resté «  » » |
| ce rouge, rejoué seul sur la vague | `npm run test:e2e -- --seulement "devis-ouvert-suit-la-base"` | 1/1, vert |
| une sonde de six tours, jetable (jamais commitée) : après « appliqué », la case lue à chaque instant | le même lanceur, sur la vague puis sur le témoin de `main` (`.git/atlas-temoin-de-main`, `ee613e3bc`) | le téléphone paraît à chaque tour, des deux côtés. Encore vide à l'instant de « appliqué » : 2 fois sur 6 sur la vague, 2 sur 6 sur `main`, et il y paraît alors de 21 à 65 ms plus tard ; les 8 autres tours, il y est déjà. Lu à l'instant de la croix, comme la suite le faisait : vide 1 fois sur 6 sur `main` (tour 6), 0 sur la vague. La course est sur `main` : la suite lisait avant que Next.js pose l'écran neuf, qu'il pose APRÈS avoir rendu le résultat de l'action (`node_modules/next/dist/client/components/router-reducer/reducers/server-action-reducer.js:258`), dans une transition (`node_modules/next/dist/client/sequential-call-server.js:27`, `app-router-instance.js:129`). Défaut du test, pas du produit : la case montre le téléphone avant qu'un doigt puisse la toucher |
| la suite corrigée, première version (l'attente bornée `quand` du même fichier, dix secondes, pour la case du téléphone du client), sur un écran figé | `npm run test:e2e -- --seulement "devis-ouvert-suit-la-base"`, le client semé une fois (`useState(props.client)` à la place de `useSuitLeServeur`, le temps de la mesure, remis ensuite) | 0/1 : « à l'écran, le téléphone du client est resté «  » » au bout des dix secondes : elle sait toujours échouer |
| la même, sur le vrai code | la même, deux fois | 1/1 puis 1/1 |
| la suite corrigée, après la relecture (toute lecture de l'écran par `surLEcran`, deux secondes ; la pause de `unGesteSurLeDevis` retirée), sur l'en-tête figé | la même, le client, l'émetteur et l'adresse du chantier semés une fois (`useState` à la place de `useSuitLeServeur`, `DevisCompletClient.tsx:481-483`, le temps de la mesure, remis ensuite : `git diff --stat -- src/` vide) | 0/1 : les trois cas rouges, chacun pour sa raison (« le téléphone du client est resté «  » », « le téléphone de l'entreprise est resté « 02 40 00 00 00 » », « l'adresse du client est «  » ») ; le quatrième vert |
| la même, sur le vrai code | la même, deux fois | 1/1 puis 1/1, les quatre cas verts chaque fois |
| ce qui a bougé depuis la batterie | `npx tsx scripts/verifier-ce-qui-a-bouge.ts` | refusé : « ce que le lot a changé atteint le niveau 3 ». Le nom de la suite contient « devis », que la gravité de l'argent lit (`scripts/_niveau-de-risque.mjs:211`) : une liste qui remonte le niveau, acceptée exprès (`.claude/rules/testing.md`). D'où la batterie rejouée |
| la batterie entière, seconde fois | `npm run verifier:avant-livraison`, sur la vague et son correctif de suite | tout vert sauf les suites navigateur, 257/258 ; le seul rouge, `test-message-sans-autre-date-e2e` (le « 1er » : « jusqu'au lundi 1er février 2027 »), rejoué sur `main` (`npx tsx scripts/verifier-rouge-prealable.ts`) : « Aucune régression nouvelle. Même sort des deux côtés ». `test-devis-ouvert-suit-la-base-e2e` (ses quatre cas) et `test-devis-facture-a-l-encre-e2e` verts ; la connexion derrière un proxy verte |

## La revue indépendante

Deux passes du skill `revue-des-oublis`, chacune par un agent qui ne voyait ni
la conversation ni les conclusions : la première sur la première version
(classe posée à la racine de cinq écrans), la seconde sur la version au
gabarit. Puis une troisième relecture, par un agent en lecture seule sur la
même consigne, du correctif de suite que la batterie de la vague a demandé. Chaque trouvaille a été relue dans le code avant d'être corrigée ou
écartée.

**Première passe : 11 trouvailles.**

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| les écrans de la pièce sans la classe : `find "src/app/chantiers/[id]" -name page.tsx` | le devis parti : sa racine (`export/page.tsx:125`) n'a pas la classe, et « Devis nº » s'écrit en `muted` (`ExportClient.tsx:532`) | vrai, `ExportClient.tsx:532` relu ; corrigé par `src/app/chantiers/[id]/export/layout.tsx`, vu rouge (3 textes) puis vert |
| les portails et l'aperçu : `grep -rn "createPortal" src/app/documents/pdf` | l'aperçu du PDF écrit en `inkSoft` et `muted` (`VisionneusePdf.tsx:461, 582, 609`) hors de toute racine marquée | vrai, les trois lignes relues ; corrigé par `estLePapierDeLaPiece` (`src/lib/visionneuse-pdf.ts`) et l'aperçu enveloppé (`src/app/documents/pdf/page.tsx`), vu rouge (« Déjà en haut d'une page. ») puis vert |
| les gris par opacité ou voile des composants montés : `grep -nE "opacity\|voile\(" src/components/atlas/MoisCharge.tsx src/components/atlas/Calendrier.tsx` | `MoisCharge.tsx:486, 725`, `Calendrier.tsx:117, 183` | d'abord laissés ; la seconde passe a montré que `Calendrier.tsx:117, 183` sont un en-tête et une phrase, pas un état : corrigés (voir plus bas). `MoisCharge.tsx:486, 725`, relus, sont des états du jour : laissés, dits (`TODO.md`) |
| ce que la règle change sans le chercher : `grep -n "inkSoft" src/components/atlas/ChoixCanal.tsx` | l'onglet actif (`ChoixCanal.tsx:98`, `actif ? colors.ink : colors.inkSoft`) ne se distingue plus que par son trait d'or | vrai, `ChoixCanal.tsx:98` relu ; gardé, et dit (`TODO.md`, « à lui montrer ») |
| même question : `grep -n "inkSoft" src/components/atlas/FlecheRetour.tsx src/components/atlas/RepartirLaMainOeuvre.tsx` | le cerne (`FlecheRetour.tsx:139`) et une bordure (`RepartirLaMainOeuvre.tsx:323`) passent à l'encre | vrai, `FlecheRetour.tsx:139` et `RepartirLaMainOeuvre.tsx:323` relus ; conséquence voulue de la règle, écrite au §728 (`ARCHITECTURE.md:42399`) |
| l'écran de retour du client : `grep -n "EcranDeRetour" "src/app/devis/[jeton]/page.tsx"` | rendu à côté de la racine marquée, gris (`LettreDuClient.tsx:129, 134`) | vrai ; corrigé par les gabarits `devis/[jeton]` et `factures/[jeton]`, vu rouge (lien périmé, 1 texte chacun) puis vert |
| la miniature des Réglages : `grep -n "encreDouce" src/app/reglages/documents/pieces.tsx` | coordonnées et numéro en encre douce (`pieces.tsx:420, 426`), quand le papier les écrit à l'encre | vrai, relu avec `teintesDe` (`document-commun.ts:146`) ; corrigé, vu rouge (2 textes) puis vert |
| ce qui est rendu au-dessus : `ls "src/app/chantiers/[id]/"` | « Chargement… » en `muted` (`src/app/chantiers/[id]/loading.tsx:13`) | vrai ; laissé (une seconde, au-dessus du gabarit), dit au §728 et dans `TODO.md` |
| les chiffres du document : `grep -rnE "colors\.(muted\|inkSoft)" <les routes> \| wc -l` | « environ cent trente » écrit sans commande | vrai ; remplacé par la commande et son compte, rejouée (`git grep -nE "colors\.(muted\|inkSoft)" origin/main -- <les six routes> \| wc -l` : 161 lignes, 38 fichiers) |
| les écrans regardés : les inventaires contre `npm run niveau` | six écrans touchés jamais ouverts | vrai ; ouverts par `npm run test:e2e -- --seulement "devis-facture-a-l-encre"` (dix-sept écrans), et regardés par `npm run voir` (« Les écrans regardés ») |
| les écrans voisins de la facture : `find "src/app/chantiers/[id]/facture" -name page.tsx` | la liste en nommait 4 sur 6 | vrai ; sans objet depuis `src/app/chantiers/[id]/facture/layout.tsx`, qui les couvre tous (`find "src/app/chantiers/[id]/facture" -name page.tsx` : 8, tous dans la suite) |

**Seconde passe : 10 trouvailles.**

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| des écrans du devis hors des gabarits : `find src/app/chantiers -name layout.tsx`, et les liens de `src/lib/chantier-etat.ts` | l'écran « Prix » (`PrixClient.tsx:304`, « Vous écrivez ce devis vous-même… » en `muted`), hors gabarit | vrai, `PrixClient.tsx:304` relu, et ses trois portes (`chantier-etat.ts:325`, `InformationsClient.tsx:145`, `EnvoiAuClient.tsx:573`) ; corrigé par `src/app/chantiers/[id]/prix/layout.tsx`, vu rouge (6 textes) puis vert |
| les exemples qui ne sont pas un `::placeholder` : `grep -rnB3 "{placeholder}"` | l'exemple de la description (`DescriptionMiseEnForme.tsx:239`) passe à l'encre mais reste droit | vrai, relu ; corrigé par son repère (`data-atlas="exemple-de-la-description"`) et la règle des exemples (`globals.css`), vu rouge (non relevé) puis vert (relevé, en italique) |
| les opacités sur un texte, dans les composants montés : `grep -n "opacity-" src/components/atlas/Calendrier.tsx` | `Calendrier.tsx:117` (les sept initiales) et `:183` (« Les jours barrés ne peuvent pas accueillir votre chantier. »), sur la page du devis chez le client ; `TODO.md` les disait « jours passés » | vrai, relu ; corrigé par la teinte (`colors.muted`), vu rouge (8 textes) puis vert ; `TODO.md` corrigé |
| les écrans sous les gabarits contre la suite : `find <les gabarits> -name page.tsx \| wc -l` | l'avoir fait (`facture/avoir/[avoirId]/page.tsx:79`) jamais ouvert ; « 11 écrans » au lieu de 12 | vrai, `avoir/[avoirId]/page.tsx:79` relu ; l'écran entre dans la suite (vert, `npm run test:e2e -- --seulement "devis-facture-a-l-encre"`), le compte est refait avec sa commande (13 avec « Prix ») |
| la mémoire : `node scripts/verifier-memoire.mjs` | rouge : `chantiers/[id]/loading.tsx` sans `src/app/` dans `ARCHITECTURE.md` et `TODO.md` | vrai ; chemins corrigés, `verifier-memoire` rejoué (« Les suites jouées ») |
| les chiffres sans commande : `git grep -c "104 lignes" src/app/globals.css` | « 104 lignes dans 22 fichiers » dans le commentaire de `globals.css:1251` | vrai, le compte venait de la première version ; le chiffre sort du commentaire, qui renvoie au §728 (`globals.css:1252`), où vit la commande |
| l'attente des pages du client : `find src/app/devis src/app/factures -name loading.tsx` | « Chargement… » de `src/app/loading.tsx:23` en `muted`, non dit | vrai, relu ; laissé (au-dessus des gabarits, une seconde) et dit au §728, `HANDOVER.md`, `TODO.md` |
| la reprise : `sed -n "1,12p" HANDOVER.md` et `grep -n "L(vu) > L(fond)" scripts/test-devis-facture-a-l-encre-e2e.ts` | `HANDOVER.md` taisait ce qui reste gris, et « rien d'autre » était faux (la suite épargne aussi un texte plus clair que son fond) | vrai ; `HANDOVER.md` corrigé |
| la miniature contre le papier : `sed -n "437,447p" src/app/reglages/documents/pieces.tsx` | le trait qui tient la place d'un montant (`pieces.tsx:445`) en encre douce, quand le papier écrit le montant à l'encre | vrai, relu avec `teintesDe` (`document-commun.ts:162`, `traitClair` pour les filets seulement) ; corrigé (`encre`) |
| l'état de l'arbre : `git status --porcelain \| grep "^??"` | six fichiers du lot non suivis, dont `PieceALEncre.tsx` qu'importent deux fichiers suivis | vrai ; ajoutés au commit du lot, vérifié par `git status --porcelain` après le commit (« Les suites jouées ») |
| ce qu'elle n'a pas pu vérifier | les suites jouées ; l'écran peint pour « Prix », la description vide, le calendrier du client, l'avoir fait, `src/app/loading.tsx` ; les états de la page du client après sa réponse | les suites : jouées, chiffres dans « Les suites jouées » ; les écrans : regardés (« Les écrans regardés »), sauf `src/app/loading.tsx`, d'une seconde, lu dans le code (`src/app/loading.tsx:23`) ; les états de la page du client : tous par `EcranDeRetour` (`grep -n "EcranDeRetour" "src/app/devis/[jeton]/page.tsx"` : périmé, accepté, refusé, corrigé), dont les deux gris sont des `inkSoft` (`LettreDuClient.tsx:129, 134`), le lien périmé vu rouge puis vert |

**Troisième relecture, sur le correctif de `test-devis-ouvert-suit-la-base-e2e` (sa première version) : 9 trouvailles.**

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| les lignes de Next.js citées : `sed -n 50,62p node_modules/next/dist/client/components/app-router-instance.js` | `app-router-instance.js:60` est la branche d'une action devancée (`wasPreempted`, posé seulement à `:155`), pas ce chemin ; les vraies transitions sont `sequential-call-server.js:27` et `app-router-instance.js:129` | vrai, les trois relues (`grep -n "wasPreempted"` : 56, 57, 155) ; la citation corrigée dans la suite, ce document et `ARCHITECTURE.md` §720 |
| le commentaire contre la mesure : `git show ae0c3f762` | « de 20 à 65 ms », quand la sonde dit 21 | vrai ; le commentaire ne donne plus d'intervalle (`scripts/test-devis-ouvert-suit-la-base-e2e.ts:71`, « en moins de 70 ms ici ») |
| le message du commit contre ce document : `git show ae0c3f762` | « toujours » de 21 à 65 ms, quand le téléphone était déjà là 8 tours sur 12 ; le commentaire présentait le retard comme constant | vrai ; le commentaire réécrit (`scripts/test-devis-ouvert-suit-la-base-e2e.ts:64`, « une fois sur six sur main », à l'instant de la croix), et le commit suivant dit que le premier message se trompait (`git log -1 --format=%B -- scripts/test-devis-ouvert-suit-la-base-e2e.ts`) |
| ce qui prouve la mesure : `git ls-files scripts \| grep sonde` | la sonde n'est pas dans le dépôt : ses chiffres ne se rejouent pas | vrai ; écarté : une sonde gardée serait du code que rien n'emploie (`CLAUDE.md` §4 quinquies). Ce qu'elle mesurait, la suite le tient désormais : l'écran attendu deux secondes au plus |
| le même défaut dans la suite : `sed -n 84,115p scripts/test-devis-ouvert-suit-la-base-e2e.ts` | les cas 2 et 3 lisent l'écran après `unGesteSurLeDevis`, qui n'attend que la base, un `networkidle` sans effet (Playwright `types.d.ts:5437`) et 500 ms fixes | vrai, relu et la note de Playwright lue ; leurs lectures passent par `surLEcran`, la pause et le `networkidle` sont retirés de `unGesteSurLeDevis` |
| même fichier : `grep -n "champ.count()"` | le compte de la case « Adresse du chantier » n'attend pas | vrai ; il passe par `surLEcran` |
| le même défaut dans les autres suites : le `grep` des lectures après un geste, et `grep -o 'waitForLoadState("networkidle")'` | 63 lectures, quatre regardées sans risque ; 54 `networkidle` dans 37 suites | vrai, rejoué : 63, et 53 après ce correctif ; pas trié, inscrit dans `TODO.md` |
| ce que l'attente peut cacher : `ChampsDuDevis.tsx:197`, `DevisCompletClient.tsx:1709`, `recaler-sur-la-base.ts:126` | une borne de dix secondes laisserait passer un écran lent, pendant lequel une case touchée renverrait l'ancienne valeur en base | vrai, relu (`onBlur` renvoie la valeur de la case sans condition) ; la borne de l'écran est de deux secondes (`surLEcran`), la raison écrite au-dessus |
| les contrôles « garde » : `grep -n "waitForTimeout(800)"` | ils lisent la base une fois, après 800 ms fixes ; l'écran étant attendu juste, ils ne peuvent plus rougir seuls | vrai, et c'était déjà vrai avant le correctif ; laissé, inscrit dans `TODO.md` avec la pause de 500 ms du cas 4 |
| ce qu'elle n'a pas pu vérifier | les mesures jouées ; `NEXT_RUNTIME` dans le serveur des suites ; une seconde requête de `navigateToKnownRoute` | les mesures : jouées (« Les suites jouées ») ; `NEXT_RUNTIME` : la sonde a vu le téléphone paraître sans navigation, donc le rendu neuf est arrivé (`declarer-l-ecriture.ts:46` ne fait rien sans lui) ; la seconde requête : pas vérifié, sans effet sur la suite, qui attend la valeur et non un délai |

## La mesure

- trouvé par la revue : 30 (11 à la première passe, 10 à la seconde, 9 à la relecture du correctif de suite)
- trouvé par le patron après livraison : 0
