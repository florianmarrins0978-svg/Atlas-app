# Ce que vous facturez : le réglage, la question de chaque facture, la ligne « Opérations », l'option pour les débits et BT-23

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| Le réglage « Vous facturez » dans Mon entreprise (sa B : rien de coché, la première facture le demande) | **codé** : trois rangées sous « Votre TVA », aucune cochée tant qu'il n'a pas répondu ; sans réponse, « Envoyer » nomme « Ce que vous facturez » dans la liste de ce qui manque, et « Compléter » mène à Mon entreprise | `src/app/reglages/CeQueVousFacturez.tsx`, `src/lib/mentions-manquantes.ts:223`, migration `drizzle/0262_ce_que_vous_facturez.sql` |
| Chez qui répond « Les deux », la carte « Cette facture » (sa A) | **codé** : sous les lignes du brouillon, « Prestations, Vente, Les deux », « Prestations » d'office ; absente d'une facture émise et chez qui n'a pas répondu « les deux » | `src/app/chantiers/[id]/facture/FactureClient.tsx:1123`, `majCategorieDeLaFacture` (`src/server/repositories/factures.ts:2015`) |
| Le papier (« proposé ») | **codé** : « Opérations » dans les références en haut à droite, facture et facture d'acompte ; *« Option pour le paiement de la taxe d'après les débits. »* parmi les mentions, chez qui a pris l'option, seulement si la facture porte de la TVA et des prestations. La plus longue, « Livraisons de biens et prestations de services », passe à la ligne sous « Opérations » sans rien chevaucher (PDF d'une facture « Les deux » rendu et regardé) | `referenceDesOperations` (`src/server/pdf/facture-pdf.ts:100`), `mentionsDeTva` (`src/lib/mention-de-la-facture.ts`) |
| Ce que la pièce partie garde | **codé** : le réglage, l'option et le choix de la facture sont figés à l'émission ; les changer ensuite ne touche ni le papier ni le fichier d'une facture partie | `identiteDeLEmetteur` (`src/server/repositories/factures.ts:380`), `scripts/test-cadre-de-facturation-db.ts` |
| BT-23 dans la Factur-X (BR-FR-08) | **codé** : S1, B1 ou M1 ; sans catégorie, la Factur-X se refuse. Les règles françaises de la FNFE ne refusent plus rien sur les factures types | `cadreDeFacturation` (`src/lib/cadre-de-facturation.ts:64`), `src/lib/facture-x.ts:194` et `:350`, `scripts/test-facture-x.ts` |
| Les mots du devis (« me vas ») | **codé** : le rappel du devis dit la phrase de la facture mot pour mot, sans les 40 € pour un particulier | `phraseDuRetard`, `src/lib/conditions-documents.ts:266` |
| La facture d'un passage d'entretien, partie avec son compte rendu | **corrigé** (le même défaut ailleurs) : elle partait sans regarder ce qui manque ; elle attend désormais dans Terminés | `src/server/repositories/contrats-entretien.ts`, `scripts/test-contrats-entretien-db.ts` |
| L'option pour les débits sur une vente de biens | **corrigé** : elle ne s'imprime plus sur une facture « Vente » ; l'option ne vaut que pour des prestations (CGI, art. 269, 2-c ; 242 nonies A, I-11° bis : « Lorsque le prestataire a opté ») | `mentionsDeTva` (`src/lib/mention-de-la-facture.ts`), `scripts/test-facture-x.ts` (cas des débits) |
| L'avoir | **corrigé** : il écrivait « prestation de services » en dur, quelle que soit sa facture, et ne portait que la mention de la franchise. Il redit la catégorie de sa facture (rien sur une facture d'avant la migration 0262, qui n'en disait rien) et ses mentions de TVA : l'autoliquidation, l'option pour les débits (CGI, art. 289, I-5 : l'avoir porte les mentions de la facture) | `src/server/pdf/avoir-pdf.ts`, `scripts/test-cadre-de-facturation-db.ts` (deux cas, rouges sans la correction) |
| BT-8, le moment où la TVA est due, dans la Factur-X | **pas exigé** : aucune règle française de la FNFE ne le nomme (schématrons v1.4.0 : `BR-FR-Flux2-Schematron-CII.sch` ne contrôle que l'année de BT-7, BR-FR-03) ; la norme européenne interdit seulement BT-7 et BT-8 ensemble (BR-CO-03). Le papier porte la mention | les schématrons de la FNFE, v1.4.0 du 4 septembre 2026 (page « ressources » de la FNFE), `BR-FR-Flux2-Schematron-CII.sch` et `FACTUR-X_EN16931.sch`, lus le 27 décembre 2026 |
| La TVA d'une vente de biens | **planche publiée** : due le mois de la facture, ou de l'acompte payé avant (CGI, art. 269, 2-a), Mon entreprise propose encore « Le mois où mon client me paie ». A, une seule ligne cochée ; B, plus de question ; chez qui fait les deux, le choix ne vaut que pour les prestations | `appli/soignee/tva-d-une-vente.html`, `docs/lot-planche-tva-d-une-vente.md` (sur `main`) |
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
- **Le papier** : `referenceDesOperations`, dans la facture et la facture d'acompte ; les mentions de TVA d'une pièce dans une seule règle, `mentionsDeTva` (l'autoliquidation, sinon la franchise, sinon l'option pour les débits sur des prestations), que `mentionDeLaFacture` pose en notes sans code.
- **L'avoir** : il redit la catégorie de sa facture et prend `mentionsDeTva`, la règle de la facture.
- **L'écran** : `CeQueVousFacturez` dans Mon entreprise, sur `ChoixEnRangees`, le dessin des rangées d'`ExigibiliteTva` mis en commun ; la carte « Cette facture ».
- **Le passage d'entretien** : sa facture demande `manquesDeLaFactureAEmettre` avant d'émettre, comme l'écran et l'envoi à l'Urssaf.

## Ce que la correction a supprimé

- `ENCORE_REFUSE` (`scripts/_juger-facture-x.ts`) et ses deux emplois : la liste de ce que les règles françaises refusaient encore est vide, elle part.
- La rédaction propre du rappel du devis, en trois cas (`src/lib/conditions-documents.ts`) : il prend `phraseDuRetard`.
- L'export de `PENALITE_PUBLIQUE`, que seul ce rappel importait, et celui de `MENTION_DEBITS`, que rien n'importait.
- « prestation de services » écrit en dur dans l'avoir (`src/server/pdf/avoir-pdf.ts`), et son propre choix de mention (la franchise seule) : il prend la règle de la facture.
- Le choix des mentions de TVA écrit dans `mentionDeLaFacture` : il vit dans `mentionsDeTva`, que l'avoir lit aussi.
- Le choix « taux public ou commercial » écrit deux fois dans `mention-de-la-facture.ts` : `penaliteDe`.
- Le dessin des rangées à cocher d'`ExigibiliteTva.tsx`, passé dans `ChoixEnRangees`.

## Ce qui a été fait autrement, et pourquoi

- **Le chiffre de BT-23 est toujours 1** (« dépôt d'une facture ») : 2 demande un net à payer nul, 4 des factures d'acompte déposées et citées, et celles de Cause ne passent par aucune plateforme ; 5 et 6 viennent de la commande publique. Confiance moyenne : la norme lue donne les codes, pas leur définition détaillée ; une vraie plateforme le dira (`src/lib/cadre-de-facturation.ts:54`).
- **L'option pour les débits ne s'imprime que si la facture porte de la TVA et des prestations** : en franchise ou en autoliquidation, l'artisan n'en reverse aucune, et la pièce porterait deux mentions qui se contredisent ; sur une vente de biens seule, l'option ne vaut pas (CGI, art. 269, 2-c).
- **Le papier de l'avoir change sans planche** : le texte change, pas la place. La phrase « Rectifie la facture… » portait déjà une catégorie, fausse pour une vente ; les mentions de TVA s'écrivent là où la franchise s'écrivait. Les mots sont ceux de la loi et de la facture.
- **La facture d'acompte de qui fait « les deux » prend « Prestations » d'office**, sans question : rien ne se choisit sur un acompte aujourd'hui. Ouvert ci-dessous.
- **Le SIRET du client n'est pas exigé** : sa planche est choisie, mais une entreprise étrangère n'a pas de SIRET et ne passe par aucune plateforme (e-reporting, BOFiP BOI-TVA-DECLA-20-30-50-10 § 50). Sans son repère (A ou B), l'exiger arrêterait ces factures.
- **La règle des manques dans le passage d'entretien est un pansement assumé** : elle vit chez chaque appelant d'`emettreFacture`, pas dans l'émission. La racine (l'émission refuse elle-même) touche les 68 suites qui émettent, souvent sur des entreprises incomplètes : `TODO.md`, « Ce que vous facturez ».

## Les inventaires

Recomptées le 27 décembre 2026, après la fusion de `main` et les corrections de la revue (sa trouvaille 10 : quatre chiffres ne se retrouvaient pas).

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot | `git diff --name-only $(git merge-base origin/main HEAD) HEAD \| wc -l`, après la fusion de `main` | 76 |
| appelants de `mentionDeLaFacture` dans `src/` | `grep -rn "mentionDeLaFacture(" src \| grep -v "export function"` | 1 (`facture-pdf.ts:89`) |
| appelants de `mentionsDeTva` dans `src/` | `grep -rn "mentionsDeTva(" src \| grep -v "export function"` | 2 (`mentionDeLaFacture`, l'avoir `avoir-pdf.ts:140`) |
| appelants de `phraseDuRetard` | `grep -rn "phraseDuRetard(" src \| grep -v "export function"` | 2 (la facture, le rappel du devis `conditions-documents.ts:266`) |
| appelants de `manquesDeLaFacture` dans `src/` | `grep -rn "manquesDeLaFacture(" src \| grep -v "export function"` | 1 (`manquesDeLaFactureAEmettre`, `factures.ts:2119`) |
| appelants d'`emettreFacture` dans `src/` | `grep -rn "emettreFacture(" src \| grep -v "export async function"` | 3 (l'écran `actions.ts:157`, l'Urssaf `actions.ts:199`, le passage d'entretien `contrats-entretien.ts:580`) ; les trois demandent ce qui manque |
| suites qui appellent `emettreFacture` | `grep -n "emettreFacture(" scripts/*.ts \| cut -d: -f1 \| sort -u \| wc -l` | 68 |
| appelants de `donneesFacture` | `grep -rn "donneesFacture(" src \| grep -v "export function"` | 5 (dont l'avoir, `avoirs.ts:146`, qui redit la catégorie) |
| appelants d'`identiteDeLEmetteur` | `grep -rn "identiteDeLEmetteur(" src \| grep -v "export function"` | 5 (dont le passage d'entretien, `contrats-entretien.ts:462`) |
| appelants de `composerFactureDAcomptePdf` | `grep -rn "composerFactureDAcomptePdf(" src \| grep -v "export async"` | 1 |
| fabriques de la Factur-X | `grep -rn "xmlFactureX(\|fabriquerFactureX(" src \| grep -v export` | 3 (`factures.ts:2817`, `facture-x-pdf.ts:56` et `:91`) ; la facture de Cause y passe par `pieceDeLaFacture` (`factures-atlas.ts:101`) |
| copies restantes du dessin des rangées | ``git grep -ln 'absolute left-\[34px\]' -- src ':!src/components/atlas/reglages/ChoixEnRangees.tsx'`` | 5 (`docs/doublons-et-rustines.md`) |
| suites base visées | `grep -rlE "mention-de-la-facture\|conditions-documents\|pdf/facture-pdf\|facture-x-pdf\|lib/facture-x\"\|facture-d-acompte\|mentions-manquantes\|facture-atlas\|cadre-de-facturation\|_entreprise-en-regle\|_facture-d-acompte\|faireLaFactureDAcompte\|manquesDeLaFactureAEmettre\|reglerExigibilite\|getFacturePourChantier" scripts --include=test-*.ts`, sans les `-e2e` : 72 ; plus celles de l'avoir (`grep -lE "pdf/avoir-pdf\|faireUnAvoir\|pdfDeLAvoir" scripts/test-*.ts`) et `test-rappels-db` | 77 |
| suites navigateur visées | `grep -lE "reglages/identite\|/facture\`\|/facture\"\|/facture'\|telecharger-facture\|ExigibiliteTva\|Je reverse ma TVA" scripts/*-e2e.ts` : 27 ; plus celles qui font une facture d'acompte, un avoir ou une autoliquidation, et la suite neuve | 32 joués : 29 à la première passe, puis 9 après la revue, dont 3 neufs (`test-prix-negatif-partout-e2e`, `test-autoliquidation-e2e`, `test-reglages-e2e`) |
| écrans atteints | `npm run niveau` (« Écrans atteints ») | 88 |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué |
|---|---|---|---|
| Un manque neuf, « Ce que vous facturez » | `grep -rn "emettreFacture(" src \| grep -v "export async function"` : 3 ; le passage d'entretien émettait sans regarder ce qui manque : **corrigé** | `grep -rn "manquesDeLaFactureAEmettre(" src \| grep -v "export async function"` : 3 (l'écran, l'Urssaf, le passage) | `npx tsx scripts/test-cadre-de-facturation-db.ts` (10, dont l'Urssaf par la porte de l'écran), `test-documents-en-regle`, `test-documents-en-regle-db`, `test-contrats-entretien-db` (rouge sans la correction, vert avec) ; `test-ce-que-vous-facturez-e2e` |
| La facture d'acompte se refuse sans réponse | `grep -ln "faireLaFactureDAcompte" scripts/test-*.ts` : 6 ; celles qui font un acompte sur une entreprise neuve : 5 rouges, réglage posé à leur montage | `grep -rn "faireLaFactureDAcompte(" src \| grep -v "export async"` : 2 | `test-facture-d-acompte-db`, `test-acompte-par-la-banque-db`, `test-fermeture-compte-db`, `test-rectifications-db`, verts ; `test-factures-d-acompte-chez-la-comptable-e2e`, vert |
| Trois colonnes figées sur la facture | `grep -rn "donneesFacture(" src \| grep -v "export function"` : 5, dont l'avoir (`avoirs.ts:146`), qui disait « prestation de services » en dur : **corrigé** | `grep -rn "identiteDeLEmetteur(" src \| grep -v "export function"` : 5 | `npx tsx scripts/test-cadre-de-facturation-db.ts` : la pièce partie garde ses mots après un réglage changé ; trois avoirs |
| « Opérations » sur le papier | `grep -rln "composerDocument(" src/server/pdf` : 7 composeurs ; seuls la facture, la facture d'acompte et l'avoir sont des factures, l'avoir redit la catégorie dans sa phrase | `grep -rn "referenceDesOperations(" src \| grep -v "export function"` : 3 | `test-facture-pdf`, `test-papier-facture-db`, `test-facture-sans-devis-db`, `test-facture-mairie-db`, `test-papier-facture-e2e`, verts ; le PDF d'une facture « Les deux » regardé |
| L'option pour les débits imprimée | `grep -rn "mentionsDeTva(\|mentionFranchise(" src/server/pdf` : 4 ; la vente de biens, où l'option ne vaut pas, et l'avoir qui ne la portait pas : **corrigés** ; le devis et le contrat n'impriment que la franchise : ce ne sont pas des factures | `grep -rn "mentionDeLaFacture(\|mentionsDeTva(" src \| grep -v "export function"` : 3 | `npx tsx scripts/test-facture-x.ts` (38 : la phrase, la note, aucune en franchise, en autoliquidation ni sur une vente), `test-cadre-de-facturation-db`, `test-mention-franchise`, `test-papier-franchise` |
| BT-23 dans la Factur-X ; refus sans catégorie | `grep -rn "xmlFactureX(" src \| grep -v export` : 1 ; la facture de Cause (`facture-atlas.ts`) : « prestations », un abonnement est un service | `grep -rn "xmlFactureX(\|fabriquerFactureX(" src \| grep -v export` : 3 | `test-facture-x` (38, dont le témoin sans cadre refusé sur BR-FR-08), `test-facture-atlas`, `test-facture-x-emission-db`, `test-facture-x-de-l-ecran-e2e` (S1 dans le fichier), verts |
| Le rappel du devis prend `phraseDuRetard` | ``git grep -n "taux d’intérêt légal\|taux d'intérêt légal" -- src/lib`` : 4 ; la clause 3 des conditions générales d'origine, une troisième rédaction : écartée, c'est son texte | `git grep -n "lignesConditionsDevis(\|ceQueLeDevisDira(" -- src \| grep -v "export function"` : 5 | `test-conditions-documents`, `test-documents-en-regle`, `test-conditions-sur-le-devis` (adaptée : elle attendait l'ancienne phrase), verts ; regardés : l'aperçu de `/reglages/documents/conditions` et le devis complet d'une entreprise |
| `ChoixEnRangees` | ``git grep -ln 'absolute left-\[34px\]' -- src ':!src/components/atlas/reglages/ChoixEnRangees.tsx'`` : 5 copies restantes, relevées dans `docs/doublons-et-rustines.md` | `grep -rln "ChoixEnRangees" src` : 3 | `npm run voir -- /reglages/identite` ; `test-ce-que-vous-facturez-e2e`, `test-reglages-e2e` |
| Un refus d'enregistrer le réglage ou la catégorie | `grep -rn "catch" src/app/reglages/ExigibiliteTva.tsx src/app/reglages/CeQueVousFacturez.tsx` : 2, le voisin rendait déjà l'ancien choix | `grep -rn "reglerCeQueVousFacturezAction\|majCategorieDeLaFactureAction" src/app \| grep -v "export async"` : 4 | `npx tsx scripts/test-cadre-de-facturation-db.ts` (un choix illisible refusé avec sa phrase) |
| `mettreEnRegle` répond « prestations » | `grep -ln "reglerCeQueVousFacturez" scripts/*.ts` : 7 (les fixtures qui répondent elles-mêmes) | `grep -ln "mettreEnRegle" scripts/*.ts` : 9 | `npx tsx scripts/test-documents-en-regle-db.ts`, `test-contrats-entretien-db`, `test-cadre-de-facturation-db`, verts |
| L'avoir redit sa facture | `grep -rn "prestation de services\." src --include=*.ts` : 0 (l'avoir était le seul) | `grep -rn "genererPdfAvoir(" src \| grep -v "export async"` : 1 | `test-avoirs-db` (9), `test-cadre-de-facturation-db` (deux cas, rouges sans la correction), `test-avoir-et-non-payee-e2e`, `test-devis-facture-a-l-encre-e2e`, `test-prix-negatif-partout-e2e`, verts |

## La revue indépendante

Le skill `revue-des-oublis`, sur le diff `46fc050d2` et la fusion `8ef25ccd3`, en lecture seule. Douze trouvailles, chacune relue dans le code avant d'en décider :

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| le même défaut dans les suites : `git grep -n "pénalités au taux\|retard de paiement :" -- 'scripts/*.ts'` | 1. `test-conditions-sur-le-devis` attend l'ancienne phrase du rappel (« pénalités », au pluriel), ses vérifications « interdit » passent à vide ; hors des 70 suites jouées | **corrigé** : jouée, rouge ; elle attend `phraseDuRetard` de son client (la règle, pas le libellé) ; `npx tsx scripts/test-conditions-sur-le-devis.ts` vert |
| les trois fonctions côte à côte : `src/app/reglages/actions.ts`, `CeQueVousFacturez.tsx`, `ExigibiliteTva.tsx:93` | 2. `reglerCeQueVousFacturezAction` lève sur un refus (en lecture seule), l'écran garde le nouveau choix sans rien dire | **corrigé** : l'action journalise et rend sa phrase, `CeQueVousFacturez` et la carte de `FactureClient.tsx` remettent l'ancien choix ; `npx tsc --noEmit` 0, `test-cadre-de-facturation-db` (un choix illisible refusé avec sa phrase) |
| `grep -n -B14 "export async function reglerCeQueVousFacturezAction" src/app/reglages/actions.ts` | 3. trois fonctions neuves posées entre une fonction existante et son commentaire | **corrigé** : chaque commentaire rendu à sa fonction (`factures.ts`, `facture/actions.ts`, `reglages/actions.ts`), relu par le même `grep -B14` ; les autres commentaires empilés de ces fichiers datent de `639edfc1e`, hors du lot |
| `git grep -n "lignesConditionsDevis(\|ceQueLeDevisDira(" -- src` | 4. l'aperçu de `/reglages/documents/conditions` et le devis complet montrent la phrase neuve, sans avoir été regardés | **corrigé** : `npm run voir -- /reglages/documents/conditions --large` et `npm run voir -- /chantiers/<id>/devis-complet --large`, le rappel allumé : la phrase d'un particulier, puis celle d'une entreprise avec les 40 € ; la démonstration rendue |
| la ligne `src/app/reglages/documents/conditions/ConditionsClient.tsx:394` | 5. la description de la mention légale ne cite ni l'option pour les débits ni « Opérations » | **écarté** : relue, elle reste vraie et ne prétend pas tout énumérer ; « Opérations » est une référence en haut à droite, pas une mention du pied (`facture-pdf.ts:198`) |
| ``git grep -n "taux d’intérêt légal" -- src/lib/conditions-generales.ts`` | 6. la clause 3 des conditions générales d'origine, une troisième rédaction, fausse pour une mairie | **écarté, à lui** : `src/lib/conditions-generales.ts:1-30` dit que c'est son texte, retenu tel quel, réécrit par chaque artisan, figé par entreprise ; avant le lot ; une ligne dans `TODO.md` |
| `grep -n "SIRET du client" TODO.md docs/QUESTIONS.md` | 7. le SIRET du client n'est pas exigé, et ses deux questions ne sont pas dans `docs/QUESTIONS.md` | **à lui** : `appli/soignee/entreprise-a-l-etranger.html` attend son A ou B, et la date ; je lui propose de les ajouter à `docs/QUESTIONS.md` (`AGENTS.md` : jamais d'office) |
| ``git show b073ee7c8:TODO.md \| grep -n "vente de biens exigible"`` | 8. la TVA d'une vente de biens, annoncée dans ce lot, ni tranchée ni dessinée ; trois lectures qui ne sont pas des choix à lui : l'option pour les débits sur une vente, la mention de l'avoir, BT-8 | **corrigé** : la planche publiée (`appli/soignee/tva-d-une-vente.html`, 200) ; l'option ne s'imprime plus sur une vente (`mentionsDeTva`, cas de `scripts/test-facture-x.ts`) ; l'avoir redit sa facture (`src/server/pdf/avoir-pdf.ts`, deux cas de `test-cadre-de-facturation-db`, rouges sans la correction) ; BT-8 : `grep -n "DueDateTypeCode" BR-FR-Flux2-Schematron-CII.sch`, aucune règle française |
| `sed -n 4417,4421p TODO.md` | 9. `TODO.md` gardait BT-23 comme reste | **corrigé** : la ligne dit BT-23 codé le 27 décembre, relue par le même `sed` |
| chaque commande de « Les inventaires » rejouée à `46fc050d2` puis à `HEAD` (`git grep … 46fc050d2`) | 10. quatre chiffres ne se retrouvaient pas | **corrigé** : toutes rejouées après la fusion de `main` (« Les inventaires ») |
| `git grep -ln "envoyerALUrssafAction" -- scripts` | 11. aucune suite n'appelle l'envoi à l'Urssaf, que le manque neuf arrête aussi | **corrigé** : un cas par la porte de l'écran, `scripts/test-cadre-de-facturation-db.ts` ; le même `git grep` le trouve |
| `git grep -n "MENTION_DEBITS" -- src scripts` | 12. `MENTION_DEBITS` exporté pour rien ; le contrôle « pas de réponse » écrit deux fois, avec deux phrases | **corrigé** pour l'export (`src/lib/mention-de-la-facture.ts:47`, privé) ; **écarté** pour le double contrôle : il suit l'adresse (`src/lib/facture-d-acompte.ts:49`), la facture d'acompte refuse avec sa propre phrase |
| ce qu'elle n'a pas pu vérifier | la suite du devis jouée ; la plus longue catégorie dans la colonne des références ; `npx tsc --noEmit` ; la démonstration du banc et son réglage ; si les questions du SIRET lui ont été posées | jouée (trouvaille 1) ; le PDF d'une facture « Les deux » rendu par `genererPdfFacturePourApercu` et regardé : la catégorie passe à la ligne sous « Opérations » ; `npx tsc --noEmit` 0 ; `src/server/db/seed.ts` pose « prestations » à la démonstration, que la batterie resème ; les questions du SIRET lui ont été posées le 27 décembre, sans réponse encore |

## Les tests

Contre une base montée (`source scripts/monter-base-locale.sh`), sans la batterie :

- **Première passe, sur le lot** : 70 suites base et pures, 65 vertes et 5 rouges, toutes du même défaut (leur entreprise neuve n'avait pas répondu au réglage, et la facture d'acompte se refusait) : réglage posé à leur montage, liste attendue mise à jour ; rejouées deux fois, vertes. Navigateur : 29 sur 29 (dont `test-ce-que-vous-facturez-e2e` 6 sur 6, `test-facture-x-de-l-ecran-e2e` 10 sur 10, S1 dans le fichier).
- **Après la fusion de `main`** : 13 suites base, vertes ; navigateur, les deux suites du lot, vertes.
- **Après les corrections de la revue** : 33 suites base et pures, 33 vertes, dont `test-cadre-de-facturation-db` (10 cas), `test-facture-x` (38), `test-avoirs-db` (9), `test-documents-en-regle` (38 vérifications), `test-conditions-sur-le-devis`, `test-contrats-entretien-db`, `test-mention-franchise`, `test-papier-franchise`, `test-dossiers-comptables-db`. Navigateur : 9 sur 9 (`test-ce-que-vous-facturez-e2e` 6, qui choisit maintenant « Les deux », la plus longue ; `test-facture-x-de-l-ecran-e2e` 10 ; `test-avoir-et-non-payee-e2e` ; `test-devis-facture-a-l-encre-e2e` ; `test-prix-negatif-partout-e2e` ; `test-autoliquidation-e2e` 4 ; `test-papier-facture-e2e` ; `test-envoyer-la-facture-e2e` 5 ; `test-reglages-e2e`).
- **Un contrôle sait échouer** : sans la correction du passage d'entretien, `test-contrats-entretien-db` rouge (« la facture est partie sans ses mentions obligatoires ») ; sans celle de l'avoir, `test-cadre-de-facturation-db` 8 sur 10, ses deux cas d'avoir rouges.
- **Les gardes** : `npx tsc --noEmit` 0 ; `test-pas-de-code-mort`, `test-pas-de-doublon`, `test-couches`, `test-chartes-lisibles`, `test-pas-de-pansement`, `test-todo-sans-titre-menteur`, `test-garde-tirets`, `test-nom-cause`, `test-aucune-fleche`, `test-toujours-un-retour`, `test-une-seule-recherche`, `test-chiffre-dans-la-case` : 12 verts ; `garde-tirets` et `garde-doublons` sur chaque fichier touché : rien refusé.
- **Regardés** : `/reglages/identite` (« Vous facturez », trois rangées, aucune cochée sans réponse) ; la carte « Cette facture » d'un brouillon chez qui fait les deux ; l'aperçu de `/reglages/documents/conditions` et le devis complet, le rappel allumé ; le PDF d'une facture « Les deux ».

## La batterie

Pas jouée. Niveau 3 (`npm run verifier:avant-livraison`) : elle attend son « oui », et `main` aussi.

## La mesure

- trouvé par la revue : 12 (8 corrigées, 1 corrigée en partie, 3 écartées ou laissées à lui, chacune avec sa raison)
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert

| Point | Qui le tranche |
|---|---|
| Le SIRET du client exigé : une entreprise à l'étranger, A (une case « À l'étranger ») ou B (deux pastilles « En France, À l'étranger ») ; et la date, dès aujourd'hui ou au 1er septembre 2027 | lui, sur `appli/soignee/entreprise-a-l-etranger.html` |
| La TVA d'une vente de biens : A (une seule ligne cochée) ou B (plus de question) ; le titre chez qui fait les deux. Avec sa comptable : une facture « Les deux » comptée comme des prestations | lui, sur `appli/soignee/tva-d-une-vente.html` ; puis le code |
| La clause 3 des conditions générales d'origine, sans le taux d'une mairie | lui : c'est son texte |
| La règle des manques dans l'émission elle-même, et non chez chaque appelant (le pansement assumé du passage d'entretien) | la session, dans son propre lot (`TODO.md`) |
| La facture d'acompte de qui fait « les deux » : « Prestations » d'office | lui, si un acompte de vente se présente |
| Les 5 copies du dessin des rangées | la session, dans leur propre lot : les fondre touche cinq écrans que ce lot n'ouvre pas |
