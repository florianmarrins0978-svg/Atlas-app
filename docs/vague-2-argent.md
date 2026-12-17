# Doublons et rustines, vague 2 (argent) : fait, et ce qui a été fait autrement

**Le 17 décembre 2026.** En réponse au prompt de la vague suivante, relayé par
lui (`docs/prompt-vague-suivante-doublons.md`). Chaque affirmation porte le
fichier qui la fonde.

**État : le code des quatre cas est commité sur la branche de la session, la
batterie attend son « oui ».** Niveau 3 (argent, `npm run niveau`). Rien n'est
sur `main`. Les chiffres de la batterie s'écriront en §7.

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
| **1. Le chiffrage** (`src/server/chiffrage/moteur.ts`) : chaque montant arrondi depuis la valeur exacte, et sa propre TVA. 1,5 j × 150,08 € à 12,5 % de marge : 292,64 € HT plus 58,53 € de TVA, TTC annoncé 351,16 € | `totauxAvecReduction`, `src/lib/reduction-devis.ts`, la règle du devis que le chiffrage prépare ; chaque part arrondie au centime avant d'entrer dans la suivante | le calcul de la TVA et du TTC recopié dans `moteur.ts` | `scripts/test-chiffrage-qui-s-additionne.ts` (neuf) : 7 cas rouges, 27 718 sur 64 960 ; puis vert, 0 sur 64 960 | ses appelants : `chiffrerChantier`, l'outil de l'assistant `calculer-chiffrage.ts`, l'orchestrateur et `proposition-builder.ts` (le HT proposé devient le montant d'une ligne), le fournisseur d'IA de démonstration. `tsc`, lint, les cinq gardes au vert. Suites base qui le traversent, pour la batterie : `test-ia-06-chiffrage`, `test-ia-08-orchestrateur`, `test-ia-02-assistant` (aucune n'affirme un chiffre du chiffrage) |
| **2. Le paiement reçu** (`src/server/repositories/paiements-facture.ts`) : lu en décimal par le refus, en nombre à virgule par l'écriture | `montantLu`, `src/lib/import-tarifs.ts`, pour le refus ET l'écriture : ce qui est écrit est exactement ce que le refus a lu | la lecture propre de `refusDuPaiement` (`exigibilite-tva.ts`) et de `refusDuReglementRecu` (`acomptes-facture.ts`) ; la lecture recopiée en ligne dans `noterPaiementDans` ; `montantPropre` ; les trois `Number(montant).toFixed(2)` ; la lecture de l'écran du paiement (`PaiementClient.tsx`) | `test-exigibilite-tva.ts`, `test-papier-devis-facture.ts` (cas neufs, rouges puis verts) ; `test-paiements-facture-db.ts` (cas neuf sur les trois portes : « 1,005 » écrit 1.01, « 2,675 » 2.68, « 1,255 » 1.26, « 1e3 » refusé), **commité seul avant la correction** (c1a02de) pour qu'on le voie rouge à la batterie | 8 suites sans base vertes (`test-acces-roles`, `test-dossier-trois-fichiers`, `test-exigibilite-tva`, `test-fec-au-hasard`, `test-papier-devis-facture`, `test-plafond-des-especes`, `test-tva-par-taux`, `test-virement-en-mots`), `tsc`, lint, gardes. Pour la batterie : 25 suites base (règlements, factures, avoirs, dossier du comptable, FEC, rappels, banque…) et 5 suites navigateur (`test-avoir-et-non-payee`, `test-papier-facture`, `test-plafond-des-especes`, `test-tva-au-paiement`, `test-tva-virement-de-la-banque`) |
| **3. Un nombre tapé** (`src/lib/chiffre-saisi.ts`) : la lecture du devis ignorait les espaces et le point des milliers et l'euro, et acceptait « 1e3 » ; celle des prix avait sa propre version | `chiffreCanonique` : espaces des milliers (y compris les deux espaces insécables), point des milliers suivi de la virgule, euro, EUR, HT et TTC autour ; « 1e3 », « 0x10 », « 12 50 », « 12€50 » refusés. `montantLu` s'écrit dessus (positif, sous 100 000 000 €, deux décimales) | la lecture propre de `montantLu` (unités, milliers, motif) ; `nombre`, exportée par `ChampsDuDevis.tsx`, qui ne faisait qu'appeler `nombreSaisi` (le compteur des copies locales baisse de 9 : voir §6) | `scripts/test-chiffre-saisi.ts` (neuf) : 7 cas rouges sur 8, puis vert | 193 suites citent ces lecteurs. 35 suites sans base vertes (prix, import des pièces et des tarifs, devis fournisseur lu, facture lue, montant de ligne, reprise des prix, prix d'achat, FEC, TVA par taux…), `tsc`, lint, gardes. Pour la batterie : 60 suites base et 98 suites navigateur |
| **4. Le montant d'un ticket** (`src/lib/achat-tva.ts`) : tout ce qui n'est pas chiffre retiré, le reste collé | `chiffreCanonique`, puis l'arrondi décimal au centime | le tri des caractères et `Math.round(n * 100) / 100` | `scripts/test-achat-tva.ts` (cas neuf : « 12/03 » rouge à 1 203, puis refusé ; `tvaDuTicket("12/03", 50)` ne rend plus rien) | 12 suites sans base vertes (`test-achat-tva`, `test-plafond-des-especes`, `test-photo-entrante`, `test-document-a-lire`…), `tsc`, lint, gardes. Pour la batterie : 4 suites base (`test-assistant-joint-les-pieces-db`, `test-reglement-panne-de-base`, `test-roles-capacites-db`, `test-ticket-en-pdf`) et 23 suites navigateur (Ma TVA, le comptable, la facture, le planning) |
| **Les deux écrans de paiement** (A23) : Ma TVA grisait « 1 234,56 » que le serveur accepte, et allumait « 12/03 » | `montantLu`, lu une fois par écran pour le bouton, « Tout le reste » et le plafond des espèces | `Number(montant.replace(",", "."))` dans `EnAttenteDePaiement.tsx` | `test-tva-au-paiement-e2e.ts` (étape neuve : « 1 000 » allume le bouton, « 12/03 » le grise), à jouer dans la batterie | 10 suites sans base vertes, `tsc`, lint, gardes. Pour la batterie : 4 suites base, 15 suites navigateur |

**Sa décision du 16 décembre, qui vaut ici** : *« Les PDF qui gardent l'ancien
montant avec 1 centime de moins, c'est pas grave. Ce qui compte, c'est que les
problèmes soient corrigés. »* Aucun paiement déjà écrit n'est réécrit.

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

- **Le cas 5** (onze lecteurs d'un montant, six d'un taux) : chacun a ses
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
- **Les suites base et navigateur** : aucune n'a été jouée ici. Elles vident la
  base ou prennent le port 3000, donc elles attendent son « oui » (`CLAUDE.md`
  §5). Elles sont toutes dans la batterie.

## 6. Ce qui a été dit et se révèle faux

- **« Les quatre cas à la racine »** : vrai pour la règle gardée et les copies
  supprimées, mais le « % » laissé dans `montantSaisi` était un cas particulier
  à côté de la règle, et il n'était écrit nulle part comme tel. Relu sur ta
  question du 17 décembre, il porte désormais « pansement assumé » et sa ligne
  dans `TODO.md`.

- **Mon premier test de la base prenait « 10,005 »** : il tombe juste en nombre
  à virgule (10,01), donc le test n'aurait jamais rougi sur l'ancien code. Ce
  sont « 1,005 », « 2,675 » et « 1,255 » qui s'écrivaient un centime en
  dessous ; le test prend ces trois-là.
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
| copies locales | **54 noms et 103 copies** le matin, **53 et 94** après |
| `tsc --noEmit` | vert après chaque correction |
| lint des fichiers touchés | vert après chaque correction (17 fichiers au dernier passage) |
| gardes | `test-pas-de-doublon`, `test-pas-de-pansement`, `test-pas-de-code-mort`, `test-couches`, `test-aucun-tiret` : verts après chaque correction |
| suites sans base | vertes après chaque correction (§3) |
| `npm run niveau` | 3, l'argent |
| `npm run verifier:avant-livraison` | **attend son « oui »** |
| `test-paiements-facture-db.ts` | à jouer sur c1a02de (rouge attendu), puis sur la branche (vert) |
| écrans à regarder (`npm run voir`) | le devis complet (« 1 234,56 » dans un prix), le paiement d'une facture, Ma TVA (en attente de paiement, un ticket) |

## 8. Ce qui reste ouvert, et qui le tranche

| | Qui |
|---|---|
| la batterie, puis `main` | **lui** (« oui »), puis la session |
| le cas 5 : onze lecteurs d'un montant, six d'un taux, les trois `nombre` de l'IA, la grille de prix | la vague suivante |
| les cas 6 à 10 (main d'œuvre dictée à la dizaine, date de règlement impossible, compteur des connexions muet, droit de facturer par défaut, facture figée sans émetteur) | les vagues suivantes |
