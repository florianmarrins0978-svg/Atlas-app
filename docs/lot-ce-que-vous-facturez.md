# Ce que vous facturez : le réglage, la question de chaque facture, la ligne « Opérations », l'option pour les débits et BT-23

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| Le réglage « Vous facturez » dans Mon entreprise (sa B : rien de coché, la première facture le demande) | **codé** : trois rangées sous « Votre TVA », aucune cochée tant qu'il n'a pas répondu ; sans réponse, « Envoyer » nomme « Ce que vous facturez » dans la liste de ce qui manque, et « Compléter » mène à Mon entreprise | `src/app/reglages/CeQueVousFacturez.tsx`, `src/lib/mentions-manquantes.ts:223`, migration `drizzle/0262_ce_que_vous_facturez.sql` |
| Chez qui répond « Les deux », la carte « Cette facture » (sa A) | **codé** : sous les lignes du brouillon, « Prestations, Vente, Les deux », « Prestations » d'office ; absente d'une facture émise et chez qui n'a pas répondu « les deux » | `src/app/chantiers/[id]/facture/FactureClient.tsx:1117`, `majCategorieDeLaFacture` (`src/server/repositories/factures.ts:2026`) |
| Le papier (« proposé ») | **codé** : « Opérations » dans les références en haut à droite, facture et facture d'acompte ; *« Option pour le paiement de la taxe d'après les débits. »* parmi les mentions, chez qui a pris l'option et seulement si la facture porte de la TVA | `referenceDesOperations` (`src/server/pdf/facture-pdf.ts:98`), `MENTION_DEBITS` (`src/lib/mention-de-la-facture.ts`) |
| Ce que la pièce partie garde | **codé** : le réglage, l'option et le choix de la facture sont figés à l'émission ; les changer ensuite ne touche ni le papier ni le fichier d'une facture partie | `identiteDeLEmetteur` (`src/server/repositories/factures.ts:417`), `scripts/test-cadre-de-facturation-db.ts` |
| BT-23 dans la Factur-X (BR-FR-08) | **codé** : S1, B1 ou M1 ; sans catégorie, la Factur-X se refuse. Les règles françaises de la FNFE ne refusent plus rien sur les factures types | `cadreDeFacturation` (`src/lib/cadre-de-facturation.ts:64`), `src/lib/facture-x.ts:193` et `:350`, `scripts/test-facture-x.ts` |
| Les mots du devis (« me vas ») | **codé** : le rappel du devis dit la phrase de la facture mot pour mot, sans les 40 € pour un particulier | `phraseDuRetard`, `src/lib/conditions-documents.ts:266` |
| La facture d'un passage d'entretien, partie avec son compte rendu | **corrigé** (le même défaut ailleurs) : elle partait sans regarder ce qui manque ; elle attend désormais dans Terminés | `src/server/repositories/contrats-entretien.ts`, `scripts/test-contrats-entretien-db.ts` |
| Le SIRET du client exigé | **pas codé** : attend ses deux réponses (une entreprise à l'étranger, A ou B ; la date) | `appli/soignee/entreprise-a-l-etranger.html` |

Livré sur la branche `claude/relaxed-noether-61oz7k` seulement. Niveau 3 (« l'argent ») : la batterie et `main` attendent son go.

## La demande

> Vous facture la B
> Les deux la A
> Le papier et client je choisis proposé

> La planche rappel des pénalité me vas

> Écoute, on fait tout avant de jouer une batterie. Donc faisons toutes les corrections et les planches.

> Continue

## Ce qui se passait

La Factur-X de Cause tombait sur BR-FR-08 : aucune trace, dans `src/`, de ce que l'artisan facture (`docs/facture-electronique-plateforme-comprise.md`). Le papier ne disait pas non plus la catégorie des opérations (242 nonies A, I, 8° bis de l'annexe II du CGI), ni l'option pour les débits (11° bis) que Mon entreprise connaît déjà (`ExigibiliteTva.tsx`). Le rappel des pénalités du devis avait sa propre rédaction, et donnait les 40 € à un particulier.

## La correction

- **La règle** : `src/lib/cadre-de-facturation.ts`, les trois réponses (`CE_QUE_L_ON_FACTURE`), la catégorie d'une facture (`categorieDeLaFacture` : rien sans réglage ; le réglage, sauf chez qui fait les deux, où la facture dit la sienne, « Prestations » d'office), les mots du papier (`MOTS_DES_OPERATIONS`), le cadre de facturation (`cadreDeFacturation`).
- **La base** (migration 0262, étendre seulement, sans `UPDATE`) : `entreprises.ce_que_vous_facturez`, et sur la facture `entreprise_ce_que_vous_facturez`, `entreprise_tva_sur_les_debits`, `categorie_operations`, chacune avec sa contrainte. Une entreprise existante n'a pas de réponse : c'est sa B, la première facture la demande.
- **L'émission** fige le réglage et l'option comme le reste de l'émetteur (`identiteDeLEmetteur`) ; le déclencheur `trg_facture_immuable` laisse passer l'écriture de l'arrêt et rien après.
- **Ce qui manque** : `manquesDeLaFacture` prend le réglage ; `refusDeLaFactureDAcompte` aussi, avec sa phrase.
- **Le papier** : `referenceDesOperations`, dans la facture et la facture d'acompte ; `mentionDeLaFacture` prend `tvaSurLesDebits` et pose la note sans code.
- **L'écran** : `CeQueVousFacturez` dans Mon entreprise, sur `ChoixEnRangees`, le dessin des rangées d'`ExigibiliteTva` mis en commun ; la carte « Cette facture ».
- **Le passage d'entretien** : sa facture demande `manquesDeLaFactureAEmettre` avant d'émettre, comme l'écran et l'envoi à l'Urssaf.

## Ce que la correction a supprimé

- `ENCORE_REFUSE` (`scripts/_juger-facture-x.ts`) et ses deux emplois : la liste de ce que les règles françaises refusaient encore est vide, elle part.
- La rédaction propre du rappel du devis, en trois cas (`src/lib/conditions-documents.ts`) : il prend `phraseDuRetard`.
- L'export de `PENALITE_PUBLIQUE`, que seul ce rappel importait.
- Le choix « taux public ou commercial » écrit deux fois dans `mention-de-la-facture.ts` : `penaliteDe`.
- Le dessin des rangées à cocher d'`ExigibiliteTva.tsx`, passé dans `ChoixEnRangees`.

## Ce qui a été fait autrement, et pourquoi

- **Le chiffre de BT-23 est toujours 1** (« dépôt d'une facture ») : 2 demande un net à payer nul, 4 des factures d'acompte déposées et citées, et celles de Cause ne passent par aucune plateforme ; 5 et 6 viennent de la commande publique. Confiance moyenne : la norme lue donne les codes, pas leur définition détaillée ; une vraie plateforme le dira (`src/lib/cadre-de-facturation.ts:49`).
- **L'option pour les débits ne s'imprime que si la facture porte de la TVA** : en franchise ou en autoliquidation, l'artisan n'en reverse aucune, et la pièce porterait deux mentions qui se contredisent.
- **La facture d'acompte de qui fait « les deux » prend « Prestations » d'office**, sans question : rien ne se choisit sur un acompte aujourd'hui. Ouvert ci-dessous.
- **Le SIRET du client n'est pas exigé** : sa planche est choisie, mais une entreprise étrangère n'a pas de SIRET et ne passe par aucune plateforme (e-reporting, BOFiP BOI-TVA-DECLA-20-30-50-10 § 50). Sans son repère (A ou B), l'exiger arrêterait ces factures.
- **La règle des manques dans le passage d'entretien est un pansement assumé** : elle vit chez chaque appelant d'`emettreFacture`, pas dans l'émission. La racine (l'émission refuse elle-même) touche les 67 suites qui émettent, souvent sur des entreprises incomplètes : `TODO.md`, « Ce que vous facturez ».

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers touchés, avant ce document | `git status --short \| wc -l` | REMPLIR |
| appelants de `mentionDeLaFacture` dans `src/` | `grep -rn "mentionDeLaFacture(" src \| grep -v "export function"` | 1 (`facture-pdf.ts:88`) |
| appelants de `phraseDuRetard` | `grep -rn "phraseDuRetard(" src \| grep -v "export function"` | 2 (la facture, le rappel du devis) |
| appelants de `manquesDeLaFacture` dans `src/` | `grep -rn "manquesDeLaFacture(" src \| grep -v "export function"` | 1 (`manquesDeLaFactureAEmettre`) |
| appelants d'`emettreFacture` dans `src/` | `grep -rn "emettreFacture(" src \| grep -v "export async function"` | 3 (l'écran, l'Urssaf, le passage d'entretien) ; les trois demandent ce qui manque |
| suites qui appellent `emettreFacture` | `grep -n "emettreFacture(" scripts/*.ts \| cut -d: -f1 \| sort -u \| wc -l` | 67 |
| appelants de `donneesFacture` | `grep -rn "donneesFacture(" src \| grep -v "export function"` | 5 (dont l'avoir, `avoirs.ts:146`, qui n'imprime pas la ligne) |
| appelants d'`identiteDeLEmetteur` | `grep -rn "identiteDeLEmetteur(" src \| grep -v "export function"` | 5 (dont le passage d'entretien, `contrats-entretien.ts:455`) |
| appelants de `composerFactureDAcomptePdf` | `grep -rn "composerFactureDAcomptePdf(" src \| grep -v "export async"` | 1 |
| fabriques de la Factur-X | `grep -rn "xmlFactureX(\|fabriquerFactureX(" src \| grep -v export` | 3 appels (l'émission, `pieceDeLaFacture`, la facture de Cause) |
| copies restantes du dessin des rangées | ``git grep -ln 'absolute left-\[34px\]' -- src ':!src/components/atlas/reglages/ChoixEnRangees.tsx'`` | 5 (`docs/doublons-et-rustines.md`) |
| suites base visées | `grep -rlE "mention-de-la-facture\|conditions-documents\|pdf/facture-pdf\|facture-x-pdf\|lib/facture-x\"\|facture-d-acompte\|mentions-manquantes\|facture-atlas\|cadre-de-facturation\|_entreprise-en-regle\|_facture-d-acompte\|faireLaFactureDAcompte\|manquesDeLaFactureAEmettre\|reglerExigibilite\|getFacturePourChantier" scripts --include=test-*.ts`, sans les `-e2e`, plus `test-rappels-db` | 70 |
| suites navigateur visées | `grep -lE "reglages/identite\|/facture\`\|/facture\"\|/facture'\|telecharger-facture\|ExigibiliteTva\|Je reverse ma TVA" scripts/*-e2e.ts`, plus celles qui font une facture d'acompte (`faireLaFactureDAcompte\|_facture-d-acompte`) et la suite neuve | 29 |
| écrans atteints | `npm run niveau` (« Écrans atteints ») | 89 |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué |
|---|---|---|---|
| Un manque neuf, « Ce que vous facturez » | le passage d'entretien émettait sans regarder ce qui manque : **corrigé** | l'écran de la facture, l'envoi à l'Urssaf, le passage d'entretien ; la facture d'acompte (son refus) | `test-documents-en-regle` (38), `test-documents-en-regle-db` (son entreprise incomplète nomme le manque), `test-cadre-de-facturation-db` (7), `test-contrats-entretien-db` REMPLIR ; navigateur : `test-ce-que-vous-facturez-e2e` |
| La facture d'acompte se refuse sans réponse | les suites qui font un acompte sur une entreprise neuve : 5 rouges, réglage posé à leur montage | `faireLaFactureDAcompte` | `test-facture-d-acompte-db`, `test-acompte-par-la-banque-db`, `test-fermeture-compte-db`, `test-rectifications-db`, verts ; `test-factures-d-acompte-chez-la-comptable-e2e` REMPLIR |
| Trois colonnes figées sur la facture | les autres pièces figées : l'avoir lit la facture (`donneesFacture`), sans imprimer la ligne ; la facture d'acompte lit l'émetteur du jour | l'aperçu, l'émission, le papier d'une pièce partie, l'acquitté | `test-cadre-de-facturation-db` : la pièce partie garde ses mots après un réglage changé |
| « Opérations » sur le papier | | facture et facture d'acompte (`facture-pdf.ts`, deux composeurs) | `test-facture-pdf`, `test-papier-facture-db`, `test-facture-sans-devis-db`, `test-facture-mairie-db`, verts ; `test-papier-facture-e2e` REMPLIR |
| L'option pour les débits imprimée | | `mentionLegaleFacture`, la Factur-X (note sans code) | `test-facture-x` (38 : la phrase, la note, aucune en franchise ni en autoliquidation), `test-cadre-de-facturation-db` (en franchise, rien) |
| BT-23 dans la Factur-X ; refus sans catégorie | la facture de Cause (`facture-atlas.ts`) : « prestations », un abonnement est un service | l'émission vers une plateforme, la pièce d'une entreprise | `test-facture-x` (38, dont le témoin sans cadre refusé sur BR-FR-08), `test-facture-atlas`, `test-facture-x-emission-db`, verts ; `test-facture-x-de-l-ecran-e2e` (S1 dans le fichier) REMPLIR |
| Le rappel du devis prend `phraseDuRetard` | | le PDF du devis, l'écran du devis complet | `test-conditions-documents`, `test-documents-en-regle`, verts |
| `ChoixEnRangees` | 5 copies restantes, relevées | `ExigibiliteTva`, `CeQueVousFacturez` | REMPLIR (`npm run voir -- /reglages/identite`) |
| `mettreEnRegle` répond « prestations » | | toutes les suites qui passent par la porte du patron | dans les 70 |

## La revue indépendante

REMPLIR

## Les tests

REMPLIR

## La batterie

Pas jouée. Niveau 3 (`npm run verifier:avant-livraison`) : elle attend son « oui », et `main` aussi.

## La mesure

- trouvé par la revue : REMPLIR
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert

| Point | Qui le tranche |
|---|---|
| Le SIRET du client exigé : une entreprise à l'étranger, A (une case « À l'étranger ») ou B (deux pastilles « En France, À l'étranger ») ; et la date, dès aujourd'hui ou au 1er septembre 2027 | lui, sur `appli/soignee/entreprise-a-l-etranger.html` |
| Une vente de biens rend la TVA exigible à la livraison, pas à l'encaissement : chez qui répond « Des ventes de biens », « Le mois où mon client me paie » ne devrait plus se proposer, et chez qui fait les deux, le relevé de TVA devrait lire la catégorie de chaque facture. Cela change son relevé de TVA | lui, avec son comptable si besoin ; puis une planche |
| La règle des manques dans l'émission elle-même, et non chez chaque appelant | la session, dans son propre lot (`TODO.md`) |
| La facture d'acompte de qui fait « les deux » : « Prestations » d'office | lui, si un acompte de vente se présente |
| L'avoir : sa ligne « Opérations » | une planche, si la mention lui est exigée (pas lu) |
| BT-8, le moment où la TVA est due, absent de la Factur-X | à relire avec une vraie plateforme |
| Les 5 copies du dessin des rangées | la session, dans leur propre lot |
