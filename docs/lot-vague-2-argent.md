# Doublons et rustines, vague 2 (argent) : fait, et ce qui a été fait autrement

**Le 17 décembre 2026.** En réponse au prompt de la vague suivante, relayé par
lui (`docs/prompt-vague-suivante-doublons.md`). Chaque affirmation porte le
fichier qui la fonde.

**État : batterie entière verte le 17 décembre (729 suites base sur 729,
254 suites navigateur sur 254, connexion derrière un proxy), cinq écrans
regardés ; le lot part sur `main` avec ce document.** Niveau 3 (argent,
`npm run niveau`). Les chiffres sont en §7.

## La demande

> « Je veux du code propre pour chaque élément. »

> « qu'il aille me chercher partout dans l'application où il y a des doublons, des rustines, et qu'on corrige ça […] et qu'une fois qu'il les a corrigés, qu'il fasse des tests pour voir si ça n'a pas cassé quelque chose d'autre ailleurs. » (16 décembre)

> « je ne veux pas de doublons, de rustine, et chaque correction doit être faite à la racine avec des vérifications. Dès qu'il y a une modification, il doit y avoir une vérification que ça n'ait pas cassé quelque chose d'autre ailleurs. » (17 décembre)

Et sur ce lot, le 17 décembre :

> « Tous corriger à la racine pas de doublon et pas de rustine ? Vérification que tout fonctionne et que rien n'a été casser ailleurs ? »

> « Je veux que tu fasse de réels test »

Le périmètre vient du prompt de la vague suivante, qu'il a relayé : les cas 1 à
4 de `docs/doublons-et-rustines.md` (le chiffrage qui ne s'additionne pas, le
paiement écrit par `toFixed`, le prix « 1 234,56 » qui devient 0, le ticket
« 12/03 » qui vaut 1 203 €), et le 5 s'il tient dans la même vague.

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot | `git diff --name-only origin/main...HEAD` | 43 |
| écrans atteints | `npm run niveau` | 87 (les écrans à adresse variable, comme le devis complet d'un chantier, n'y sont pas nommés) |
| suites sans navigateur qui importent un fichier du lot | le motif tiré du diff, `git diff --name-only origin/main...HEAD -- src \| sed -E 's#^src/##; s#\.tsx?$##' \| paste -sd'\|'`, puis `git grep -lE "(<le motif>)\"" -- 'scripts/test-*.ts' \| grep -vc -- "-e2e\."` | 129 ; plus 5 de la première liste, tirée d'un motif écrit de mémoire (montant de ligne, reprise des prix, cadences, garde des doublons, `repository-tests-3`) : 134, jouées une à une sur une base montée ici, **134 vertes** ; et `test-ia-08-orchestrateur`, `test-ia-02-assistant`, qui traversent le chiffrage sans l'importer : vertes |
| suites navigateur des écrans touchés | les suites navigateur qui importent un fichier du lot (12), plus celles qui ouvrent la feuille de main d'œuvre (`git grep -l "_main-oeuvre-e2e\|feuille-mo\|poser-main-doeuvre" -- 'scripts/test-*-e2e.ts'`), les grilles (`reglages/prix`), le paiement et Ma TVA (`facture/paiement\|termines/tva`) | 42, dans la batterie ; `test-montants-tapes-e2e` (6 sur 6), `test-tva-au-paiement-e2e`, `test-ligne-ouverte-devis-e2e` jouées avant elle |
| ce qui emploie le dépôt des lignes de devis | `git grep -l "nombreDeLigneLu\\|repositories/lignes-prix" -- src scripts` | 118 |
| ce qui emploie le dépôt des paiements | `git grep -l "repositories/paiements-facture" -- src scripts` | 46 |
| ce qui emploie les deux refus de paiement | `git grep -l "exigibilite-tva\\|acomptes-facture" -- src scripts` | 39 |
| ce qui emploie la lecture d'un nombre tapé | `git grep -l "chiffre-saisi" -- src scripts` | 17 |
| ce qui emploie `montantLu` | `git grep -l "import-tarifs" -- src scripts` | 25 |
| ce qui emploie le papier de la facture | `git grep -l "pdf/facture-pdf" -- src scripts` | 21 |
| ce qui emploie la grille de prix | `git grep -l "repositories/grille-prix\\|GrillesPrixClient" -- src scripts` | 19 |
| ce qui emploie le prix dicté | `git grep -l "prestation-structuree" -- src scripts` | 15 |
| ce qui emploie l'apprentissage de la grille | `git grep -l "services/apprendre-grille" -- src scripts` | 4 |
| ce qui emploie la feuille de main d'œuvre | `git grep -l "FeuilleMainDoeuvre" -- src scripts` | 7 |
| ce qui emploie `montantSaisi` | `git grep -l "achat-tva" -- src scripts` | 20 |
| ce qui emploie la ligne ouverte | `git grep -l "ligneOuverteAEcrire" -- src scripts` | 4 |
| ce qui emploie le chiffrage | `git grep -l "chiffrage/moteur" -- src scripts` | 2 |
| les écrans de paiement et ce qui les cite | `git grep -l "EnAttenteDePaiement\\|PaiementClient" -- src scripts` | 9 |
| noms supprimés encore cités | `git grep -n "nombreDeLigneAdmis\\|exigerNombresDeLigne\\|montantPropre" -- src scripts` | 0 |
| lectures à la main d'un nombre qui restent (cas 5) | `git grep -nE "replace\(\",\", \"\.\"\)" -- src` | 59 (61 avant la revue des oublis : la grille de prix, serveur et écran) |
| lectures par `Number(String(…))` dans `src/lib` | `git grep -n "Number(String(" -- src/lib` | 9 |
| écrans regardés | `npm run voir -- /chantiers/<id>/devis-complet`, `npm run voir -- /chantiers/<id>/facture`, `npm run voir -- /chantiers/<id>/facture/paiement`, `npm run voir -- /termines/tva`, `npm run voir -- /reglages/prix`, après la batterie, sur ses données de démonstration | 5 : le devis complet, la facture, le paiement d'une facture, Ma TVA, Mes prix ; aucun ne signale d'erreur serveur. La feuille de main d'œuvre est une feuille montante, que `npm run voir` n'ouvre pas : ses gestes sont joués par `test-montants-tapes-e2e` (6 sur 6, dans la batterie) |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui l'emploie | Ce qui y a été joué |
|---|---|---|---|
| cas 1 : le chiffrage compte sa TVA par `totauxAvecReduction` | `git grep -nE "\.times\(.*(taux\|Tva)" -- src/server src/lib` : 15 calculs de TVA ; lus, les contrats d'entretien (2), le papier, l'avoir : chacun part d'un montant déjà au centime, pas le même défaut ; les autres (acomptes, remises, le devis lui-même) non relus un par un | `git grep -l "chiffrage/moteur" -- src scripts` : 2 | `test-chiffrage-qui-s-additionne` : 27 718 sur 64 960 rouges, puis 0 ; `tsc`, lint, gardes |
| cas 2 : le paiement s'écrit tel que son refus l'a lu (`montantLu`) | `git grep -n "Number(.*).toFixed(2)" -- src/server/repositories` : 0 | `git grep -l "repositories/paiements-facture" -- src scripts` : 46 | `test-paiements-facture-db` rouge sur c1a02de, vert sur la branche (21 sur 21) ; 8 suites sans base ; les 97 suites ; `test-tva-au-paiement-e2e` 9 sur 9 ; `test-montants-tapes-e2e` (« 1e3 », « 1,005 ») |
| cas 3 : `chiffreCanonique` lit les milliers et les unités, refuse « 1e3 » | `git grep -nE "replace\(\",\", \"\.\"\)" -- src` : 61 lectures à la main, le cas 5 | `git grep -l "chiffre-saisi" -- src scripts` : 17 | `test-chiffre-saisi` rouge puis vert ; 35 suites sans base ; les 97 suites ; `test-montants-tapes-e2e` (le prix d'une ligne), `test-ligne-ouverte-devis-e2e` 6 sur 6 |
| cas 4 : le ticket lit par `chiffreCanonique` | `git grep -n "replace(/\[^0-9" -- src` : 1, la saisie de la répartition de la main d'œuvre, inscrite au cas 5 | `git grep -l "achat-tva" -- src scripts` : 20 | `test-achat-tva` rouge puis vert ; 12 suites sans base ; `test-montants-tapes-e2e` (le ticket) |
| les deux écrans de paiement lisent par `montantLu` | `git grep -n "Number(montant" -- src/app` : 2, chacun met en forme un montant de la base, aucun ne lit une saisie | `git grep -l "EnAttenteDePaiement\\|PaiementClient" -- src scripts` : 9 | `test-tva-au-paiement-e2e` 9 sur 9 (« 1 000 » allume, « 1e3 » grise) ; `test-montants-tapes-e2e` |
| relecture : le contrôle d'une ligne de devis lit et rend ce qu'il a lu (`nombreDeLigneLu`), le dépôt l'écrit | `git grep -n "Number(String(" -- src/lib` : 9 lectures de quantités dictées ou rendues par l'IA, le cas 5 | `git grep -l "nombreDeLigneLu\\|repositories/lignes-prix" -- src scripts` : 118 | `test-nombres-de-ligne-db` rouge puis vert ; `test-chiffre-saisi` ; les 97 suites, vertes |
| relecture : la ligne ouverte lit par `chiffreCanonique` | `git grep -n "Number(String(ligne" -- src` : 0 | `git grep -l "ligneOuverteAEcrire" -- src scripts` : 4 | `test-ligne-ouverte-devis` rouge puis vert ; `test-montants-tapes-e2e`, la ligne ouverte rouge sur 02bf24a, verte sur la branche ; `test-ligne-ouverte-devis-e2e` 6 sur 6 |
| relecture : les unités se lisent dans tout ordre (`UNITES_AUTOUR`) | `git grep -n "UNITES_AUTOUR" -- src` : 2, sa définition et son emploi | `git grep -l "chiffre-saisi" -- src scripts` : 17 | `test-chiffre-saisi` rouge puis vert ; `test-import-tarifs`, `test-import-tarifs-db`, dans les 97 |
| relecture : la déclaration du pansement du « % » | `git grep -n "pansement assumé" -- src` : 11, chacun avec sa ligne dans `TODO.md` | `git grep -l "achat-tva" -- src scripts` : 20 | `test-pas-de-pansement` vert ; rien ne change à l'exécution |
| revue des oublis : la main d'œuvre TTC de la facture par `totauxAvecReduction` | `git grep -n "times(new Decimal(1).plus" -- src` : 0 | `git grep -l "pdf/facture-pdf" -- src scripts` : 21 | `test-papier-devis-facture` rouge puis vert ; les 19 suites du papier une à une (allure, attestation, facture, Factur-X, polices, franchise…) : 19 vertes ; les 134 suites |
| revue des oublis : le prix dicté arrondi par `montantLu` | `git grep -nE "Number\([^)]*\)\.toFixed\(2\)" -- src/lib` : 3, deux commentaires et `import-tableau.ts:472`, qui suit un motif à deux décimales au plus (exact, pas le même défaut) ; et `src/server/orchestrateur/workflow.ts:78`, la moyenne des prix, déjà à l'inventaire | `git grep -l "prestation-structuree" -- src scripts` : 15 | `test-prestation-structuree` rouge puis vert ; les 134 suites |
| revue des oublis : la grille de prix lit et écrit par `montantLu`, serveur et écran | `git grep -n "toFixed(2)" -- src/server/repositories/grille-prix.ts src/app/reglages/prix` : 0 | `git grep -l "repositories/grille-prix\|GrillesPrixClient" -- src scripts` : 19 | `test-cases-reglables-db` rouge puis vert ; `test-haie-par-essence-db` ; les 134 suites ; l'écran des grilles dans la batterie (`test-cases-reglables-e2e`, `test-prix-e2e`) |
| revue des oublis : le prix appris d'un devis se divise en décimal | `git grep -nE "/ [a-zA-Z.]+\)\.toFixed\(2\)" -- src` : 1, la moyenne des prix (`workflow.ts:78`), à l'inventaire | `git grep -l "services/apprendre-grille" -- src scripts` : 4 | `test-haie-par-essence-db` rouge puis vert ; `test-devis-grilles`, `test-dictee-devis-identite-db`, dans les 134 |
| revue des oublis : le prix du jour de la main d'œuvre par `montantLu` | `git grep -n "quantiteTapee(" -- src` : 3, des quantités (A26, à l'inventaire) | `git grep -l "FeuilleMainDoeuvre" -- src scripts` : 7 | `test-montants-tapes-e2e` rouge puis vert (6 sur 6) ; les suites navigateur de la feuille dans la batterie (`test-feuille-main-oeuvre-e2e`, `test-main-oeuvre-barre-e2e`, `test-planche-b-devis-e2e`…) |

Et partout : `npx tsc --noEmit` à 0, ESLint à 0 sur les fichiers touchés, les
cinq gardes et `verifier:memoire` verts.

---

## 1. Verdicts sur le prompt

Les quatre premiers cas de `docs/doublons-et-rustines.md` ont été lus dans le
code et mesurés avant toute correction. **Les quatre sont vrais**, et deux sont
plus graves que l'inventaire ne le disait.

| Cas | Verdict | Ce que la mesure a ajouté |
|---|---|---|
| 1. Le chiffrage proposé ne s'additionne pas | **vrai, et plus large** | l'inventaire comptait le TTC faux 3 000 fois sur 10 001. Sur 64 960 chiffrages balayés : 27 718 faux, dont 18 810 où le TTC ne vaut pas HT plus TVA, et 13 600 où le HT ne vaut pas sous-total plus marge (le second défaut n'était pas relevé) |
| 2. Un paiement reçu s'écrit en nombre à virgule | **vrai, et pire** | « 1,005 » accepté pour 1,01 € et écrit 1,00 €, comme dit. Mais aussi : « 1e3 » et « 0x10 » passaient le refus et s'écrivaient **1 000 €** et **16 €** en base. La lecture du montant était écrite trois fois dans `paiements-facture.ts` (en ligne, `montantPropre`, l'écriture) |
| 3. Un prix tapé « 1 234,56 » devient 0 | **vrai** | « 1.234,56 », « 8 € » et « 12€50 » aussi. L'écran des prix les acceptait |
| 4. Un ticket « 12/03 » vaut 1 203 € | **vrai** | « 1e3 » donnait 13 €, « 45,90 (2 articles) » 45,90 €, « 1,005 » 1,00 € |
| 5. Treize lectures d'un montant, six d'un taux | **vrai, pas dans cette vague** | onze lecteurs et six lecteurs de taux : trop pour une vague de trois à cinq corrections (§5) |

Le bouton « en attente de paiement » de Ma TVA (inventaire B, A23) est entré
dans la vague avec le cas 2 : il lit le même montant que le paiement.

## 2. Les mesures, avant toute correction

Les mêmes entrées données à chaque version (les cas qui divergeaient sont
désormais dans `scripts/test-chiffre-saisi.ts`, `test-achat-tva.ts`,
`test-exigibilite-tva.ts`, `test-papier-devis-facture.ts`,
`test-paiements-facture-db.ts`) :

| tapé | `montantLu` (prix) | `chiffreCanonique` (devis) | `montantSaisi` (ticket) | paiement écrit | prix d'une ligne de devis |
|---|---|---|---|---|---|
| 0 | refus | 0 | 0 | refus | 0 |
| (vide) | refus | refus | refus | refus | 0 |
| 1 234,56 | 1234.56 | **refus** | 1234.56 | 1234.56 | **0** |
| 1.234,56 | 1234.56 | **refus** | **refus** | refus | **0** |
| 8 € | 8.00 | **refus** | 8 | 8.00 | **0** |
| 1,005 | 1.01 | 1.005 | **1** | **1.00** | 1.005 |
| 2,675 | 2.68 | 2.675 | 2.68 | **2.67** | 2.675 |
| -5 (une remise) | refus | -5 | -5 | refus | -5 |
| 12/03 | refus | refus | **1203** | refus | 0 |
| 1e3 | refus | **1000** | **13** | **1000.00** | **1000** |
| 0x10 | refus | **16** | **10** | **16.00** | **16** |
| 12 50 | **1250.00** | refus | **1250** | **1250.00** | 0 |
| 12€50 | **1250.00** | refus | **1250** | **1250.00** | 0 |
| 45,90 (2 articles) | refus | refus | **45.9** | refus | 0 |
| 20 % | refus | refus | 20 | refus | 0 |
| 250000000 | refus | 250000000 | 250000000 | refus | 250000000 |

En gras : ce qui est faux. Après la vague, les quatre premières colonnes lisent
toutes par `chiffreCanonique` : « 12/03 », « 1e3 », « 0x10 », « 12 50 »,
« 12€50 » et « 45,90 (2 articles) » sont refusés partout ; « 1 234,56 »,
« 1.234,56 » et « 8 € » sont lus 1234.56 et 8 partout ; un montant s'arrondit
au centime en décimal (« 1,005 » 1,01 ; « 2,675 » 2,68).

## 3. Les quatre corrections

Chacune : la mesure, un test rouge d'abord, une seule version gardée dans
`src/lib/`, les autres supprimées, le test gardé, puis la vérification de tous
ceux qui s'en servaient **avant** la correction suivante.

| Ce qui était faux | La règle gardée | Ce que la correction a supprimé | Le test rouge, puis vert | Ce qui a été rejoué pour voir que rien n'a cassé ailleurs |
|---|---|---|---|---|
| **1. Le chiffrage** (`src/server/chiffrage/moteur.ts`) : chaque montant arrondi depuis la valeur exacte, et sa propre TVA. 1,5 j × 150,08 € à 12,5 % de marge : 292,64 € HT plus 58,53 € de TVA, TTC annoncé 351,16 € | `totauxAvecReduction`, `src/lib/reduction-devis.ts`, la règle du devis que le chiffrage prépare ; chaque part arrondie au centime avant d'entrer dans la suivante | le calcul de la TVA et du TTC recopié dans `moteur.ts` | `scripts/test-chiffrage-qui-s-additionne.ts` (neuf) : 7 cas rouges, 27 718 sur 64 960 ; puis vert, 0 sur 64 960 | ses appelants : `chiffrerChantier`, l'outil de l'assistant `calculer-chiffrage.ts`, l'orchestrateur et `proposition-builder.ts` (le HT proposé devient le montant d'une ligne), le fournisseur d'IA de démonstration. `tsc`, lint, les cinq gardes au vert. Suites base qui le traversent : `test-ia-06-chiffrage` (elle affirme une TVA de 200,40 € et un TTC de 1 202,40 € : écrit ici d'abord « aucune n'affirme un chiffre », c'était faux, trouvé par la revue des oublis), `test-ia-08-orchestrateur`, `test-ia-02-assistant`, jouées (§7) |
| **2. Le paiement reçu** (`src/server/repositories/paiements-facture.ts`) : lu en décimal par le refus, en nombre à virgule par l'écriture | `montantLu`, `src/lib/import-tarifs.ts`, pour le refus ET l'écriture : ce qui est écrit est exactement ce que le refus a lu | la lecture propre de `refusDuPaiement` (`exigibilite-tva.ts`) et de `refusDuReglementRecu` (`acomptes-facture.ts`) ; la lecture recopiée en ligne dans `noterPaiementDans` ; `montantPropre` ; les trois `Number(montant).toFixed(2)` ; la lecture de l'écran du paiement (`PaiementClient.tsx`) | `test-exigibilite-tva.ts`, `test-papier-devis-facture.ts` (cas neufs, rouges puis verts) ; `test-paiements-facture-db.ts` (cas neuf sur les trois portes : « 1,005 » écrit 1.01, « 2,675 » 2.68, « 1,255 » 1.26, « 1e3 » refusé), **commité seul avant la correction** (c1a02de) pour qu'on le voie rouge à la batterie | 8 suites sans base vertes (`test-acces-roles`, `test-dossier-trois-fichiers`, `test-exigibilite-tva`, `test-fec-au-hasard`, `test-papier-devis-facture`, `test-plafond-des-especes`, `test-tva-par-taux`, `test-virement-en-mots`), `tsc`, lint, gardes. Pour la batterie : 25 suites base (règlements, factures, avoirs, dossier du comptable, FEC, rappels, banque…) et 5 suites navigateur (`test-avoir-et-non-payee`, `test-papier-facture`, `test-plafond-des-especes`, `test-tva-au-paiement`, `test-tva-virement-de-la-banque`) |
| **3. Un nombre tapé** (`src/lib/chiffre-saisi.ts`) : la lecture du devis ignorait les espaces et le point des milliers et l'euro, et acceptait « 1e3 » ; celle des prix avait sa propre version | `chiffreCanonique` : espaces des milliers (y compris les deux espaces insécables), point des milliers suivi de la virgule, euro, EUR, HT et TTC autour ; « 1e3 », « 0x10 », « 12 50 », « 12€50 » refusés. `montantLu` s'écrit dessus (positif, sous 100 000 000 €, deux décimales) | la lecture propre de `montantLu` (unités, milliers, motif) ; `nombre`, exportée par `ChampsDuDevis.tsx`, qui ne faisait qu'appeler `nombreSaisi` (le compteur des copies locales baisse de 9 : voir §6) | `scripts/test-chiffre-saisi.ts` (neuf) : 7 cas rouges sur 8, puis vert | 193 suites citent ces lecteurs. 35 suites sans base vertes (prix, import des pièces et des tarifs, devis fournisseur lu, facture lue, montant de ligne, reprise des prix, prix d'achat, FEC, TVA par taux…), `tsc`, lint, gardes. Pour la batterie : 60 suites base et 98 suites navigateur |
| **4. Le montant d'un ticket** (`src/lib/achat-tva.ts`) : tout ce qui n'est pas chiffre retiré, le reste collé | `chiffreCanonique`, puis l'arrondi décimal au centime | le tri des caractères et `Math.round(n * 100) / 100` | `scripts/test-achat-tva.ts` (cas neuf : « 12/03 » rouge à 1 203, puis refusé ; `tvaDuTicket("12/03", 50)` ne rend plus rien) | 12 suites sans base vertes (`test-achat-tva`, `test-plafond-des-especes`, `test-photo-entrante`, `test-document-a-lire`…), `tsc`, lint, gardes. Pour la batterie : 4 suites base (`test-assistant-joint-les-pieces-db`, `test-reglement-panne-de-base`, `test-roles-capacites-db`, `test-ticket-en-pdf`) et 23 suites navigateur (Ma TVA, le comptable, la facture, le planning) |
| **Les deux écrans de paiement** (A23) : Ma TVA grisait « 1 234,56 » que le serveur accepte, et allumait « 1e3 », qu'il refuse | `montantLu`, lu une fois par écran pour le bouton, « Tout le reste » et le plafond des espèces | `Number(montant.replace(",", "."))` dans `EnAttenteDePaiement.tsx` | `test-tva-au-paiement-e2e.ts` (étape neuve : « 1 000 » allume le bouton, « 1e3 » le grise) | 10 suites sans base vertes, `tsc`, lint, gardes. Pour la batterie : 4 suites base, 15 suites navigateur |

**Sa décision du 16 décembre, qui vaut ici** : *« Les PDF qui gardent l'ancien
montant avec 1 centime de moins, c'est pas grave. Ce qui compte, c'est que les
problèmes soient corrigés. »* Aucun paiement déjà écrit n'est réécrit.

## 3 bis. Ce que la première relecture a fait corriger

Avant de lancer la batterie, une relecture menée par un autre agent, sans mes
conclusions sous les yeux, a repris le lot. Chaque point a été vérifié dans le
code avant d'être cru, et chacun a eu son test rouge avant sa correction.

| Ce qu'elle a trouvé | La correction, à la racine | Ce que la correction a supprimé | Le test rouge, puis vert |
|---|---|---|---|
| **Créé par le cas 3.** Le contrôle d'une ligne de devis (`nombreDeLigneAdmis`) lisait par `Number()`, le montant de la ligne par `chiffreCanonique`. Le cas 3 a fait refuser « 1e3 » au second, pas au premier : une requête forgée écrivait 1 000 € de prix unitaire et un montant de 0,00 € | le contrôle lit par `chiffreCanonique` et rend ce qu'il a lu (`nombreDeLigneLu`, `src/lib/montant-ecrivable.ts`) ; le dépôt des lignes écrit ce nombre-là, jamais le texte reçu | la lecture par `Number()` du contrôle ; `exigerNombresDeLigne`, qui ne rendait qu'un oui ; l'écriture du texte reçu tel quel (« 1 234,56 » admis par le contrôle, puis refusé par PostgreSQL : une erreur 500) | `test-chiffre-saisi.ts` (« 1e3 passe le contrôle d'une ligne »), `test-nombres-de-ligne-db.ts` (deux cas neufs, refusés par PostgreSQL avant, écrits 1234.56 et 600.00 après) |
| La ligne ouverte d'un devis vide (`ligneOuverteAEcrire`) lisait le prix par `Number()` : « 1 234,56 » tapé avant la description ne faisait pas naître la ligne, et le prix se perdait | `chiffreCanonique`, la lecture qui écrira la case | ses deux lectures par `Number()` | `test-ligne-ouverte-devis.ts` (cas neuf) ; et le geste au navigateur, ci-dessous |
| `montantLu`, posé sur `chiffreCanonique` au cas 3, refusait « HT 400 », « TTC 1 250,00 », « 400 HT € », que sa lecture d'avant lisait | les unités se lisent devant ou derrière le nombre, dans n'importe quel ordre (`UNITES_AUTOUR`) | rien : la même règle, élargie | `test-chiffre-saisi.ts` (cas neuf) |
| Les deux contrôles du « 1e3 » ne prouvaient rien : à l'écran, l'étape « 12/03 » était grisée avant comme après ; dans la base, « 1e3 » venait après deux paiements, quand le reste dû suffisait à le refuser | l'écran essaie « 1e3 », que l'ancien bouton allumait (`Number("1e3")` vaut 1 000) ; la base essaie « 1e3 » d'abord, quand 1 440 € restent dus, et lit la raison du refus | les deux étapes qui ne discriminaient pas | joué sur l'ancien code (c1a02de) : « « 1e3 » a été accepté », rouge ; vert sur la branche |
| Le pansement du « % » était mal déclaré : il ne vaut pas que pour le taux, tout champ lu par `montantSaisi` prend « 45 % » pour 45 € (le total payé d'un ticket, le total hors facture) | la déclaration le dit, dans le code et dans `TODO.md` | rien : c'est une déclaration | (aucun : rien ne change à l'exécution) |

**Gardé malgré la relecture, et pourquoi.** Le dépôt des paiements écrit
`montantLu(…) ?? ""`. Ce n'est pas un défaut maquillé : le refus relit le même
texte juste avant et rend le bon message ; un « "" » qui passerait quand même
serait refusé par PostgreSQL, jamais écrit en silence ; et les refus ne sont
appelés que par ce dépôt.

## 3 ter. Ce que la revue des oublis a fait corriger

Le skill `revue-des-oublis`, sur le lot fini, a rendu douze trouvailles. Chacune
a été lue dans le code avant d'être crue (le fichier et la ligne sont dans la
colonne de gauche). Quatre étaient le même défaut que les cas 1, 2 et 4,
ailleurs : corrigées à la racine, chacune avec son test rouge.

| Ce qu'elle a trouvé, lu dans le code | La correction, à la racine | Ce que la correction a supprimé | Le test rouge, puis vert |
|---|---|---|---|
| **Le prix du jour de la feuille de main d'œuvre** (`src/components/atlas/FeuilleMainDoeuvre.tsx`, `const tarifLu = quantiteTapee(tarif)`) se lisait comme une quantité, tout ce qui n'est pas chiffre retiré : « 12/03 » valait 1 203 € le jour, « 1e3 » 13 €. Le même défaut que le cas 4 | `montantLu`, et l'écran garde son texte (« × 450 € ») | la lecture du prix par `quantiteTapee` et ses trois `String(tarifLu)` | `test-montants-tapes-e2e.ts` (cas neuf, au navigateur) : rouge, « « 12/03 » a été lu comme un prix : 1 203,00 €HT », puis vert |
| **La grille de prix** (`src/server/repositories/grille-prix.ts`, `lireMontant` puis `montant.toFixed(2)` ; sa copie à l'écran, `GrillesPrixClient.tsx`) : sa lecture à elle, puis une écriture en nombre à virgule. « 1,005 » écrit 1,00 €, « 1e3 » 1 000 €. Le même défaut que le cas 2 | `montantLu`, au serveur et à l'écran : ce que la case affiche est ce que le serveur écrit | `lireMontant` du dépôt (le compteur des copies locales baisse de 1), sa copie à l'écran, les deux `toFixed(2)` | `test-cases-reglables-db.ts` (cas neuf) : rouge, « '1.00' == '1.01' », puis vert |
| **Le prix appris d'un devis** (`src/server/services/apprendre-grille.ts`, `(montant / longueur).toFixed(2)`, même chose à la tonne) : divisé en nombre à virgule, 1,13 € pour 2 m s'apprenait 0,56 €. Le même défaut, et déjà à l'inventaire (B, A8) | la division en décimal (`parUnite`), et l'arrondi est celui de la case (`montantLu`) | les trois écritures par `toFixed(2)` | `test-haie-par-essence-db.ts` (cas neuf) : rouge, puis vert (0,57 €) |
| **Le prix dicté** (`src/lib/prestation-structuree.ts`, `prixLu` : `Number(montant).toFixed(2)`) : « 1,005 » dicté devenait 1,00 €. Le même défaut que le cas 2 | `montantLu` sur ce que `montantDicte` a lu | l'arrondi en nombre à virgule et le refus de zéro, que `montantLu` fait déjà | `test-prestation-structuree.ts` (cas neuf) : rouge, puis vert (1,01 €) |
| **La main d'œuvre TTC de la facture** (`src/server/pdf/facture-pdf.ts`, `informations()`) : recalculée d'un trait à pleine précision, à côté de la règle des totaux du même papier. Le même défaut que le cas 1. L'exemple de la revue (100,05 €, 10 %, 20 %) ne diverge pas : mesuré, c'est 99,99 € remisés de 7 % à 5,5 % qui donne 98,11 € contre 98,10 € | `totauxAvecReduction`, comme les totaux | le calcul en ligne et l'import de `Decimal` | `test-papier-devis-facture.ts` (cas neuf) : rouge, « montant de la main d’œuvre TTC : 98,11 € », puis vert |

## La revue indépendante

Deux relectures. La première, avant que le skill `revue-des-oublis` arrive sur
`main` : un agent sans mes conclusions, qui a reçu le diff et la demande. La
seconde, par le skill lui-même, sur le lot fini : douze trouvailles, toutes
lues dans le code avant d'en rien faire.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| première : les lectures d'un nombre que le lot laisse à côté de celles qu'il fond (`git grep -n "Number(" -- src/lib/montant-ecrivable.ts src/lib/ligne-ouverte-devis.ts`) | 2 : le contrôle d'une ligne de devis et la ligne ouverte lisaient encore par `Number()`, et le cas 3 avait décalé le premier de son montant | corrigées à la racine (§3 bis), lu : `src/lib/montant-ecrivable.ts:125` (`nombreDeLigneLu`), `src/lib/ligne-ouverte-devis.ts:101` ; rouges puis vertes : `npx tsx scripts/test-nombres-de-ligne-db.ts`, `npx tsx scripts/test-ligne-ouverte-devis.ts` |
| première : les tests qui ne rougiraient pas sur l'ancien code, en relisant `scripts/test-tva-au-paiement-e2e.ts` et `scripts/test-paiements-facture-db.ts` | 2 : « 12/03 » à l'écran (déjà grisé avant), « 1e3 » en base (refusé par le reste dû) | rendus discriminants, joués sur l'ancien code (c1a02de) : `npx tsx scripts/test-paiements-facture-db.ts` rend « « 1e3 » a été accepté », rouge ; vert sur la branche |
| première : ce que `montantLu` lisait avant le cas 3 (`git show c1a02de:src/lib/import-tarifs.ts`) | 1 : « HT 400 », « 400 HT € » refusés ; et « 1 250 ,00 », « 1 2 5 0,00 » | les unités élargies, lu : `src/lib/chiffre-saisi.ts:53` (`UNITES_AUTOUR`) ; `npx tsx scripts/test-chiffre-saisi.ts` rouge puis vert. Les deux autres gardés refusés, avec leur raison (§5) |
| première : les pansements déclarés du lot (`git grep -n "pansement assumé" -- src/lib/achat-tva.ts`) | 1 : le « % » ne vaut pas que pour le taux | la déclaration corrigée, lu : `src/lib/achat-tva.ts:85`, `TODO.md:140` |
| première : ce qui s'écrit sans être relu (`git grep -n "?? \"\"" -- src/server/repositories/paiements-facture.ts`) | 1 : `montantLu(…) ?? ""`, trois fois | écarté, avec sa raison (§3 bis), lu : `src/server/repositories/paiements-facture.ts:285`, `:596`, `:643`, chacune après le refus qui relit le même texte |
| première : les lecteurs d'un nombre que l'inventaire ne liste pas, relus par la session (`git grep -nE "function (montantMainDoeuvreValide\|memeValeur)" -- src/lib`) | 1 : cinq lecteurs, dont deux faux sur de l'argent | inscrits au cas 5, lu : `docs/doublons-et-rustines.md:98` |
| skill, trouvailles 1 à 4 : le même défaut ailleurs (`git grep -nE 'replace\\(/\\[\\^\\\\d' -- src`, `git grep -nE "Number\\([^)]*\\)\\.toFixed\\(2\\)" -- src`, `git grep -nF '.replace("€", "")' -- src`, `git grep -nE "\\.times\\(.*(taux\|Tva)" -- src/server src/lib`) | 4 : le prix du jour de la main d'œuvre, la grille de prix (et le prix appris, A8), le prix dicté, la main d'œuvre TTC de la facture | les quatre vrais une fois lus, corrigés à la racine (§3 ter), lu : `src/components/atlas/FeuilleMainDoeuvre.tsx:155`, `src/server/repositories/grille-prix.ts:101`, `src/app/reglages/prix/GrillesPrixClient.tsx:100`, `src/server/services/apprendre-grille.ts:46`, `src/lib/prestation-structuree.ts:79`, `src/server/pdf/facture-pdf.ts:178`. L'exemple chiffré de la quatrième était faux : mesuré, 100,05 € à 10 % et 20 % ne diverge pas, 99,99 € à 7 % et 5,5 % si. Rouges puis verts : `npx tsx scripts/test-papier-devis-facture.ts`, `npx tsx scripts/test-prestation-structuree.ts`, `npx tsx scripts/test-cases-reglables-db.ts`, `npx tsx scripts/test-haie-par-essence-db.ts`, `npm run test:e2e -- --seulement "montants-tapes"` |
| skill, trouvaille 5 : les appelants non joués (`git grep -ln "chiffrage/moteur" -- src scripts`, `npm run niveau`) | 1 : `test-ia-06-chiffrage` affirme une TVA et un TTC du chiffrage, et la ligne du cas 1 (§3) disait le contraire ; `test-plafond-des-especes-e2e` et `test-papier-facture-e2e` pas joués | vrai, lu : `scripts/test-ia-06-chiffrage.ts:59`. La phrase du §3 corrigée ; `npx tsx scripts/test-ia-06-chiffrage.ts` vert, et `test-ia-08-orchestrateur`, `test-ia-02-assistant` ; les deux suites navigateur dans la batterie (§7) |
| skill, trouvaille 6 : une liste sans sa commande, les 18 commandes de `## Les inventaires` rejouées une à une (`git diff --name-only origin/main...HEAD -- src` contre le motif des suites) | 1 : le motif des 97 suites ne couvrait pas neuf fichiers du lot (`exigibilite-tva`, `acomptes-facture`, `chiffrage/moteur`…) | vrai : la liste se tire désormais du diff (`git diff --name-only origin/main...HEAD -- src`), 134 suites, jouées vertes une à une (inventaires, §7) |
| skill, trouvaille 7 : un écran touché non regardé (`npm run niveau`) | 1 : la facture, Ma TVA déductible, le comptable, les tarifs, les fournisseurs, l'entretien, et les autres | vrai : regardés après la batterie, `npm run voir -- /chantiers/<id>/facture/paiement` et quatre autres (inventaires, ligne des écrans regardés), aucune erreur serveur. Deux factures renvoyaient du paiement vers la facture : réglées en entier par les suites (1 440 € sur 1 440 €, 1 200 € sur 1 200 €, lu en base), et la page renvoie une facture soldée, lu : `src/app/chantiers/[id]/facture/paiement/page.tsx:25`. La pastille « À régler avant » d'une facture soldée dit l'échéance de toute facture émise, lu : `src/app/chantiers/[id]/facture/FactureClient.tsx:796` ; le lot n'y touche pas (`git diff origin/main --stat -- "src/app/chantiers/[id]/facture/"` : `PaiementClient.tsx` seul). Les comptables, tarifs, fournisseurs et l'entretien : leurs suites navigateur dans la batterie, vertes |
| skill, trouvaille 8 : l'inventaire du cas 5 (`git grep -n "A26" -- docs/doublons-et-rustines/inventaire-B.md`) | 1 : les quatorze lecteurs d'une quantité (A26, dont `quantiteTapee`) n'y étaient pas, et « onze lectures » n'avait pas sa commande | vrai, lu : `docs/doublons-et-rustines/inventaire-B.md:50`. Inscrits, avec la commande et son nombre : `docs/doublons-et-rustines.md:98` |
| skill, trouvaille 9 : ce que sa demande voulait, phrase par phrase (`## La demande`) | 1 : le cas 3 tenu à moitié, à l'écran ce qui ne se lit pas vaut encore 0 sans un mot | vrai, lu : `src/lib/chiffre-saisi.ts:87` (`nombreSaisi`). Écarté de ce lot : un refus visible change l'écran, donc une planche d'abord (`CLAUDE.md` §3 bis). Écrit à l'inventaire : `docs/doublons-et-rustines.md:96` |
| skill, trouvaille 10 : une règle de `CLAUDE.md` enfreinte, le doublon (`montantSaisi` contre `montantLu`) | 1 : les deux arrondissent au centime ; la déclaration du « % » disait « quand le taux aura sa lecture », or `tauxTvaValide` existe | lu : `src/lib/import-tarifs.ts:72`, `src/lib/achat-tva.ts:84`, `src/lib/reduction-devis.ts:109`. L'arrondi écarté : leurs contrats diffèrent (le ticket admet zéro et les négatifs, le prix non), et ce qu'ils partagent, la lecture, est déjà `chiffreCanonique`. La déclaration corrigée : `src/lib/achat-tva.ts:85`, `TODO.md:140` |
| skill, trouvaille 11 : le doublon `lire` de `factures.ts` contre `nombreDeLigneLu` | 1 : la correction d'une ligne de facture laisse passer un négatif, et un nombre démesuré fait une erreur de base | vrai, lu : `src/server/repositories/factures.ts:1405`, `src/server/db/schema.ts:3196` (`numeric(10,2)`), et `grep -rn "CHECK" drizzle/*.sql \| grep -i lignes_facture` : rien. Antérieur au lot ; inscrit (`docs/doublons-et-rustines.md:124`) : borner comme une ligne de devis refuserait le négatif, et une ligne de facture qui retire de l'argent est sa décision |
| skill, trouvaille 12 : la mémoire (`git grep -n "nombreDeLigneAdmis" -- ARCHITECTURE.md`) | 1 : un paragraphe nommait `nombreDeLigneAdmis` comme la règle actuelle | vrai ; la mention « devenu `nombreDeLigneLu` », lu : `ARCHITECTURE.md:36207` |
| ce qu'elle n'a pas pu vérifier | rien sous ce nom : sa consigne d'alors n'avait pas cette liste (elle est arrivée sur `main` après la revue). Trois doutes dans ses trouvailles : `import-tableau.ts` (trouvaille 3), l'absence de contrainte sur `lignes_facture` (11), des archives datées (12) | lus par la session : `src/lib/import-tableau.ts:471` n'admet que deux décimales au plus, `toFixed` y est exact, écarté ; `grep -rn "CHECK" drizzle/*.sql \| grep -i lignes_facture` ne rend rien, le doute était juste ; `ARCHITECTURE.md:36207` garde son texte daté, avec la mention de ce que le nom est devenu |

## 4. Fait autrement que le prompt, et pourquoi

- **La lecture gardée est celle du devis, et celle des prix s'écrit dessus.**
  `chiffreCanonique` lisait déjà les quantités, les prix et les taux de la ligne
  de devis ; `montantLu` y ajoute ses bornes d'un prix (positif, plafonné, deux
  décimales). Garder `montantLu` comme base aurait refusé une remise négative
  dans une ligne de devis.
- **`montantLu` reste dans `src/lib/import-tarifs.ts`.** Le déménager dans un
  fichier de lecture aurait touché tous ses importateurs pour un nom de
  fichier : hors du cas, et un lot qui fait deux choses ne se défait plus pour
  une seule.
- **« % » n'est pas une unité pour `chiffreCanonique`.** Retiré comme l'euro, un
  taux « 20 % » deviendrait un montant de 20, et la lecture d'un tableau de
  tarifs, qui prend pour prix la dernière colonne la plus remplie de montants,
  pourrait prendre la colonne des taux.
- **Un pansement reste, et il est avoué.** Le champ du taux d'un ticket passe
  par `montantSaisi`, une lecture de montant. Refuser « 20 % » y aurait vidé la
  TVA calculée et rangé le ticket avec 0 € de TVA déductible : le « % » final
  s'y retire donc encore. C'est écrit « pansement assumé » dans
  `src/lib/achat-tva.ts` et dans `TODO.md`, et cela part avec la règle des taux
  (cas 5). Le fondre maintenant aurait créé une septième lecture d'un taux.
- **Le HT d'un chiffrage peut bouger d'un centime** par rapport à hier : les
  parts sont désormais arrondies au centime avant de s'additionner, comme sur
  le devis. Le chiffrage est une proposition, jamais enregistrée telle quelle.

## 5. Laissé, et pourquoi

- **Le cas 5** (les lecteurs d'un montant qui restent, six d'un taux, quatorze d'une quantité) : chacun a ses
  appelants et ses écrans ; les fondre tous fait une vague à lui seul. La liste
  à jour est dans `docs/doublons-et-rustines.md`, ligne 5.
- **Les trois `nombre` de l'IA** (ticket, allure du devis, croquis) : une copie
  mot pour mot l'une de l'autre, qui colle elle aussi les chiffres (« 12/03 »
  rendu par le modèle donne 1 203 € sur un ticket). Inscrits à l'inventaire,
  avec le cas 5.
- **Ce qui ne se lit pas, dans une ligne de devis, vaut encore 0.** « 1 234,56 »
  est lu ; « 12/03 » tapé dans un prix devient 0 sans un mot. L'inventaire
  proposait un refus visible : c'est un changement d'écran, donc une planche
  d'abord (`CLAUDE.md` §3 bis), et ce n'était pas le cas 3. Inscrit à
  l'inventaire.
- **« 1 250 ,00 » et « 1 2 5 0,00 » restent refusés par `montantLu`**, que sa
  lecture d'avant acceptait. L'import des pièces cherche
  `\d[\d\s .]*,\d{2}` dans le texte d'un PDF, qui peut rendre ces formes ;
  ce n'est pas vérifié sur de vrais PDF. Un montant refusé y reste vide et
  signalé, jamais inventé.
- **Cinq lecteurs que l'inventaire ne listait pas**, trouvés par la relecture,
  y sont désormais (ligne 5), dont deux faux sur de l'argent : la saisie de la
  répartition de la main d'œuvre (« 12,50 » vaut 1 250 €) et la quantité du
  devis d'arrosage (« 12/03 » vaut 1 203). Ils partent avec le cas 5.

## 6. Ce qui a été dit et se révèle faux

- **« Ma TVA allumait « 12/03 » »** : faux. L'ancien bouton lisait par
  `Number()`, qui ne lit pas « 12/03 » : il était déjà grisé. C'est « 1e3 »
  qu'il allumait. La phrase fausse était dans ce document, dans l'inventaire et
  dans le message du commit db738e0 ; les deux premiers sont corrigés, le
  commit ne se réécrit pas.
- **« Rien de cassé ailleurs »** n'était pas encore vrai : le cas 3 avait
  décalé le contrôle d'une ligne de devis et le calcul de son montant (§3 bis,
  première ligne). Aucune suite ne l'aurait vu.

- **« Les quatre cas à la racine »** : vrai pour la règle gardée et les copies
  supprimées, mais le « % » laissé dans `montantSaisi` était un cas particulier
  à côté de la règle, et il n'était écrit nulle part comme tel. Relu sur ta
  question du 17 décembre, il porte désormais « pansement assumé » et sa ligne
  dans `TODO.md`.

- **Mon premier test de la base prenait « 10,005 »** : il tombe juste en nombre
  à virgule (10,01), donc le test n'aurait jamais rougi sur l'ancien code. Ce
  sont « 1,005 », « 2,675 » et « 1,255 » qui s'écrivaient un centime en
  dessous ; le test prend ces trois-là.
- **« Aucune suite n'affirme un chiffre du chiffrage »** (§3, ligne du cas 1) :
  faux, `test-ia-06-chiffrage` affirme sa TVA et son TTC. Trouvé par la revue
  des oublis ; la suite a été jouée.
- **« Les 97 suites qui importent le code touché »** : la liste venait d'un
  motif écrit de mémoire, et neuf fichiers du lot n'y étaient pas (le chiffrage,
  les deux refus de paiement…). Elle se tire désormais des fichiers du lot
  eux-mêmes : 134 suites.
- **« Les quatre cas à la racine, le même défaut cherché ailleurs »** : le
  même défaut restait à quatre endroits (le prix du jour de la main d'œuvre, la
  grille de prix, le prix dicté, la main d'œuvre TTC de la facture), trouvés
  par la revue des oublis et corrigés (§3 ter).
- **Le compteur des copies locales baisse de 9, pour une seule fonction
  supprimée.** Ce n'est pas neuf copies fondues : `nombre` n'est plus exportée,
  donc les neuf fonctions locales du même nom ne copient plus rien d'exporté.
  Trois d'entre elles restent une vraie copie l'une de l'autre (ci-dessus), et
  l'inventaire les tient puisque le compteur ne les voit plus.
- **Les noms exportés en double ne baissent pas** (53 avant, 53 après) : les
  règles fondues dans cette vague portaient des noms différents, que le
  compteur ne sait pas rapprocher. Les copies sont supprimées quand même ; seul
  ce document et l'inventaire le disent.

## 7. Les chiffres

| | |
|---|---|
| noms exportés en double | **53 et 120 fichiers**, avant comme après |
| copies locales | **54 noms et 103 copies** le matin, **53 et 94** après les quatre cas, **52 et 93** après la revue des oublis (`lireMontant` de la grille) |
| `tsc --noEmit` | vert après chaque correction |
| lint des fichiers touchés | vert après chaque correction (17 fichiers au dernier passage, puis les 12 de la relecture) |
| gardes | `test-pas-de-doublon`, `test-pas-de-pansement`, `test-pas-de-code-mort`, `test-couches`, `test-aucun-tiret` : verts après chaque correction |
| suites sans base | vertes après chaque correction (§3) |
| les suites qui importent un fichier du lot | **97 sur 97 vertes** après la première relecture (liste tirée d'un motif écrit de mémoire, trop étroit) ; **134 sur 134 vertes** après la revue des oublis, la liste tirée du diff (inventaires), jouées une à une sur une base montée ici ; et `test-ia-08-orchestrateur`, `test-ia-02-assistant` |
| les suites du papier de la facture | **19 sur 19 vertes**, après la correction de la main d'œuvre TTC |
| `npm run niveau` | 3, l'argent |
| `npm run verifier:avant-livraison` | **vert**, le 17 décembre de 10 h 15 à 11 h 33 (Paris), sur 0bc6ffc : types, lint, atelier, construction, mémoire, fournisseurs d'IA, **729 suites base sur 729**, **254 suites navigateur sur 254**, connexion derrière un proxy |
| `test-paiements-facture-db.ts` | **rouge sur c1a02de** (« 1,005 » écrit 1.00 ; puis, l'étape remise en tête, « « 1e3 » a été accepté »), **vert sur la branche** (21 sur 21) |
| `test-nombres-de-ligne-db.ts` | **rouge** avant la correction de la relecture (le texte reçu partait tel quel, et PostgreSQL refusait « 1 234,56 », « 1,5 », « 400 € » et « HT 400 »), **vert** après |
| `test-montants-tapes-e2e.ts` (neuf, ses gestes au navigateur) | sur c1a02de, **4 rouges** : le prix de devis écrit 0, « 1e3 » sans refus à l'écran, les paiements écrits 1000.00 et 1.00, la TVA du ticket « 12/03 » à 200,50 € ; sur 02bf24a, **la ligne ouverte rouge** (rien d'écrit) ; sur la branche, **5 sur 5 verts**, puis, avec le cas neuf du prix du jour (rouge : « 12/03 » affiché 1 203,00 € HT), **6 sur 6** ; joués avec `test-tva-au-paiement-e2e` (9 sur 9, l'étape « 1e3 » comprise) et `test-ligne-ouverte-devis-e2e` (6 sur 6) |
| écrans regardés (`npm run voir`) | 5 sur ses données de démonstration, aucune erreur serveur : le devis complet, la facture, le paiement d'une facture, Ma TVA, Mes prix |

## La mesure

- trouvé par la revue : 20 (8 par la première relecture, une écartée avec sa raison ; 12 par le skill `revue-des-oublis`, toutes vraies une fois lues dans le code, dont deux laissées hors du lot avec leur raison : le cas 3 à moitié, qui demande une planche, et la ligne de facture, qui demande sa décision)
- trouvé par le patron après livraison : 0

## 8. Ce qui reste ouvert, et qui le tranche

| | Qui |
|---|---|
| le cas 5 : les lecteurs d'un montant qui restent, six d'un taux, quatorze d'une quantité, les trois `nombre` de l'IA | la vague suivante |
| la correction d'une ligne de facture : un négatif y passe ; le borner comme le devis le refuserait | **lui** : une ligne de facture peut-elle retirer de l'argent ? |
| ce qui ne se lit pas dans une ligne de devis vaut 0 sans un mot (le cas 3 à moitié) | une planche d'abord, puis **lui** |
| les cas 6 à 10 (main d'œuvre dictée à la dizaine, date de règlement impossible, compteur des connexions muet, droit de facturer par défaut, facture figée sans émetteur) | les vagues suivantes |
