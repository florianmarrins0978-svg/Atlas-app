# Le dossier comptable se remplit sans banque

Sa règle du 20 décembre 2026 :

> « Même si j'ai pas de banque reliée, le dossier comptable doit pouvoir se
> remplir manuellement. »

Elle prolonge celle du 14 décembre (`ARCHITECTURE.md` §705) : *« on ne peut pas
avoir des documents qui ne se remplissent pas si on en remplit certains à la
main, ils doivent tous se suivre »*. Elle touche tous les artisans : sans le
contrat avec le prestataire bancaire (`docs/A-FAIRE.md` §13), seul le
propriétaire de l'application peut relier une banque.

## Ce qui se remplit aujourd'hui sans banque, mesuré

Mesure du 20 décembre, sur la base de cette session : une entreprise sans
banque, une facture de 1 200 € payée par chèque, un ticket Leroy Merlin de
120 € saisi dans Ma TVA, puis le dossier composé comme à l'arrêt
(`composerLeDossier`).

| | entre au dossier ? | preuve |
|---|---|---|
| la facture | oui : registre, Excel Ventes, FEC (VT, 411, 706, 44574) | la mesure |
| son chèque noté | oui : FEC (BQ, 5112 contre 411, la TVA passe de 44574 à 44571) | la mesure, §705 |
| le ticket saisi dans Ma TVA | **non** : ni au FEC, ni à l'onglet Achats (son en-tête seul), ni au PDF | la mesure |
| son écran « Pour mon comptable » | **non** : sans ligne de banque, le dossier en cours est remplacé par « Aucune banque reliée », et « Voir le dossier » n'existe pas (seul « Arrêter mon dossier ici » mène à l'aperçu) | `DossierEnCours.tsx:127` et `:159`, `ArretDuDossier.tsx` ; vu à l'écran, figé le 20 décembre |
| chez elle, le dossier en cours | ventes émises pendant le dossier oui (« 3 factures. ») ; **achats non** (« Aucune pièce pour l'instant. » : sa rangée ne lit que les lignes de banque) ; **factures d'avant payées pendant non** | `rangsDuDossierEnCours`, `dossierEnCoursDuClient` (`acces-comptables.ts`) ; vu à l'écran, figé le 20 décembre |

Pourquoi : un achat n'entre au dossier que par la ligne de banque à laquelle
son ticket est relié (`lignesDuDossier`, puis `pourLeDossier`). Un ticket seul
n'a pas de chemin. Et un achat de Ma TVA ne sait pas comment il a été payé :
la table `achats_tva` n'a aucun moyen de paiement.

## Ce que je propose

1. **Un achat saisi dans Ma TVA entre au dossier à sa date**, comme une vente :
   la charge et sa TVA au journal des achats, la dette au fournisseur (401).
   C'est sa règle ; il n'y a rien à choisir.
2. **La pièce est la seule source de l'achat, la banque ne fait que le
   payer**, comme pour les ventes depuis §705 : une ligne de banque reliée au
   ticket écrit 401 contre 512, jamais la charge une seconde fois. Sans cela,
   un ticket rangé en novembre puis payé par une ligne lue en décembre
   compterait deux fois.
3. **Son écran montre le dossier en cours même sans banque** : ses ventes, ses
   achats, et la banque en une ligne, à relier quand il voudra.
4. **Chez elle, les trois rangées se remplissent de la même façon** : Achats
   et frais lit les pièces saisies, avec ou sans ligne de banque ; Ventes
   ajoute les factures d'avant payées pendant le dossier, qui disent quand
   elles ont été payées.

## Ce qu'il tranche

**Le paiement d'un achat sans banque.**

- **A, recommandée.** Rien de plus à saisir, sauf « Payé en espèces ? » sur le
  ticket. La dette au fournisseur reste ouverte jusqu'à ce que la banque, ou
  sa comptable avec son relevé, la solde. Les espèces ne passent jamais par
  une banque : c'est le seul moyen que rien d'autre ne dira. Rien n'est
  inventé.
- **B, son choix du 21 décembre.** « Payé par » sur chaque ticket (chèque,
  virement, espèces, carte), et le dossier écrit le paiement tout de suite. Un
  geste de plus à chaque ticket, et une date de carte qui n'est pas celle du
  débit.

**L'apparence**, sur la planche posée sur ses vrais écrans figés (`CLAUDE.md`
§3 bis) :
<https://florianmarrins0978-svg.github.io/Atlas-app/soignee/dossier-sans-banque.html>.
« Aujourd'hui » et « Proposé » chez lui, « Chez elle », puis la feuille d'un
achat en A et en B. Figée par `appli/scripts/dossier-sans-banque/figer.mts`
(un compte d'essai sans banque, sa comptable entrée par sa porte), composée
par `composer.mjs` à côté.

## Ses réponses du 21 décembre

- *« un ticket scanné ou rempli, enfin ou pris en photo, même si j'ai pas de
  banque, il faut qu'il arrive »* : il arrive déjà dans Ma TVA, en TVA
  **déductible** (vu à l'écran, compte sans banque : trois achats, 54,26 €) ;
  le scan et la saisie à la main passent par la même action
  (`src/app/termines/tva/actions.ts:164`). Ce qui manque, c'est le dossier :
  le point 1 ci-dessus.
- *« oui tu peux remplacer par ça »* : sans banque, le point ne dit plus
  « Tout est justifié » (rien ne peut savoir qu'une dépense manque), il compte :
  « 3 achats, 2 règlements », sur le fond neutre du bloc d'aujourd'hui. Le mois
  ne répète pas le point : il n'a plus d'état, comme ceux de l'année.
- *« Les boutons, je les trouve pas très jolis. Et je veux pas que quand on
  clique, ça se sélectionne en noir »* : sur la feuille d'un achat, la pastille
  choisie de « Quoi » se remplit du vert plein de l'appli (aujourd'hui en
  noir, `FeuilleAchat.tsx`, la nature choisie). Au codage, la même feuille a
  une seconde sélection noire, le taux d'une autoliquidation
  (`FeuilleAchat.tsx`, la ligne « Son taux ») : elle passe au vert avec.
- *« B mais je veux les bouton en vert pas les tuiles »* : **B**. « Payé par »
  sous « Total payé », quatre boutons au dessin de « Quoi », deux par deux (à
  390 px, quatre sur une ligne laissaient « Carte » seule dessous), dans
  l'ordre de la facture (`MOYENS_PROPOSES`), verts une fois choisis. Les
  tuiles de la facture (`TuilesDuMoyen`), essayées le même jour, sont
  écartées.
- *« 2 non, garde le même aspect qui existe déjà »* : le contour noir de la
  case choisie de « Mes relevés » (`DossierEnCours.tsx:196`) reste tel quel.

## Codé le 21 décembre

Les quatre points proposés, et B : `docs/lot-dossier-sans-banque.md`,
`ARCHITECTURE.md` §743. Le point 4 compris : chez elle, Ventes ajoute les
factures d'avant payées pendant le dossier, avec le jour de leur règlement.

Ses réponses du même soir : un achat en espèces plus gros que la caisse
prend ce qu'elle a, et le reste est un apport du dirigeant (108 en
entreprise individuelle, 4551 en société), au lieu de bloquer l'arrêt
(*« 1 ok »*) ; le 512 pour le chèque, le virement et la carte reste (*« 4 ok »*) ;
un autre numéro se pose dans Réglages, Numéros de compte.

## Ce qui reste ouvert

| quoi | qui le tranche |
|---|---|
| « Payé par » sur un ticket déjà saisi ; la catégorie d'un ticket « Autre » sans banque ; les factures de fournisseurs, qui n'entrent encore que par une ligne de banque ; un ticket seul rejeté dans Mes dossiers | quatre planches à dessiner (son « 2 ok » du 21 décembre), puis lui |
| la batterie, et les 27 suites navigateur des écrans touchés | son « oui » |
