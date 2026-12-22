# La TVA d'un acompte, au mois où il est reçu (22 décembre 2026)

Lot 1 de la vague 2 des acomptes (`docs/plan-acomptes-vague-2.md`). Pas encore
sur `main` : sa poussée attend son go, et aucune batterie n'a été jouée (« Pas
de batterie »).

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| La TVA d'un acompte entre au relevé du mois où il est reçu | fait | `tvaAuJourRecu` (`src/server/repositories/paiements-facture.ts`), `partsDeLAcompte` (`src/lib/exigibilite-tva.ts`), migration `drizzle/0255_tva_d_un_acompte.sql` |
| Calculée sur le devis qui fait foi, taux par taux, puis figée | fait | `lireTvaDuDevisQuiFaitFoi` (`src/server/repositories/devis.ts`) ; la répartition par `ventilerParTaux`, la règle de la page par taux |
| La facture ne la recompte pas | fait, aux deux régimes | `partsDesReglements` et `entreesDuReleve` (`src/lib/exigibilite-tva.ts`) |
| « Oui ça me va » : sans devis, rien ne se devine, Ma TVA le dit | fait | `acomptesSansTvaFigee`, `phraseDesAcomptesEnAttente` ; l'écran : « 1 acompte sans devis : sa TVA attend la facture. » |
| « 1 » : le FEC par le 4191, la facture le reprend au 411 | fait | `ecrituresDuDossier` (`src/lib/fec-import.ts`) ; `scripts/test-fec-acomptes.ts` |
| Question 12 à sa comptable | écrite | `appli/soignee/questions-au-comptable.html#q12` |
| Rangé par un dossier arrêté, l'acompte ne se corrige plus en place ; retiré, il s'annule au dossier suivant | fait | `refusDeCorrigerUnAcompteRange`, `annulerApresLArretDans` |
| La ligne de banque d'un acompte reçu avant sa facture | **pas dans ce lot** : lot 2 | elle reste « à justifier », et le dossier qui la porte ne s'arrête pas |

Ce que la correction a supprimé : le partage de l'acompte que j'avais d'abord
écrit à part (une seconde règle de prorata, trouvaille 6 de la revue), et la
reconstruction des lignes d'acompte dans le relevé à côté de la règle
(trouvaille 5). Le refus « daté d'avant la facture » ne vise plus un acompte qui
porte sa TVA. Rien d'autre n'est retiré : le lot ajoute une notion (la TVA
figée) qui n'existait pas.

## La demande

> Elle doit rentrer au relevé de tva et son justificatif c'est l'acompte

(sa décision du 20 décembre, `TODO.md`, « LES ACOMPTES NOTÉS AU FIL DU
CHANTIER »), puis ses réponses du 22 décembre :

> Oui ça me vas

(à : « un acompte noté sans devis envoyé n'entre pas au relevé avec une TVA
devinée ; Ma TVA le signale, et il entre à l'émission »)

> 1

(à : « Je code avec ce schéma, et je l'écris comme question 12 pour ta
comptable »)

> Pas de batterie

## Ce qui a été fait autrement, et pourquoi

- **La facture soldée par ses seuls acomptes** : quand le devis et la facture
  ne disent pas la même TVA (un avenant, un taux changé), la différence se
  déclare à l'émission (`ecartDesAcomptes`) ; le FEC la fait passer du 44574 au
  44571 le même jour (`tvaDueALEmission`). Sans cela, Ma TVA et le FEC ne
  disaient plus la même chose (trouvaille 2).
- **Un acompte noté avant la migration** n'a pas de TVA figée ; il attend sa
  facture comme avant. Aucune reprise des anciennes lignes : figer aujourd'hui
  un acompte d'octobre ferait entrer sa TVA dans un mois peut-être déjà déclaré.
- **Écartée, la trouvaille 4** (l'acompte dans l'onglet « Ventes » de l'Excel) :
  ce registre liste des factures et des avoirs ; un acompte reçu avant sa
  facture n'en est pas une. Il est au FEC et dans la balance (« Comptes » :
  4191, 44571). Il y entrera avec sa facture d'acompte (lot 3).

## Les inventaires

| Liste | Commande | Nombre |
|---|---|---|
| fichiers du lot | `git diff --cached --name-only HEAD \| wc -l` | 40, plus ce document et sa page |
| appelants de `reglementSaisiLe` | `git grep -n "reglementSaisiLe(" -- src \| grep -v "function reglementSaisiLe" \| wc -l` | 6 : `paiements-facture.ts` ×5, `banque.ts` ×1 ; tous passent le troisième argument |
| appelants de `refusDuPaiement` | `git grep -n "refusDuPaiement(" -- src \| grep -v "export function" \| wc -l` | 2 : `noterPaiement` (inchangé) et `remettrePaiement` (passe la TVA figée) |
| lieux qui écrivent `paiements_facture` | `grep -n "insert(paiementsFacture)\|update(paiementsFacture)" src/server/repositories/paiements-facture.ts \| wc -l` | 8, tous lus : 5 posent la TVA figée ou la gardent, `porterLesAcomptesNotes` et deux mises à jour de rang ne la touchent pas |
| suites qui importent un module touché | `scripts/test-*.ts` filtrés par import (`/tmp/…/suites.txt`) | 147 : 120 sans navigateur, 27 navigateur |
| écrans dont l'affichage change | `git diff --cached --name-only HEAD -- src/app` | 2 : `/termines/tva`, `/termines/tva/collectee` ; plus le dossier du comptable (PDF, FEC), que lit `/termines/comptable/apercu` |
| questions à sa comptable | `grep -c 'class="question" id="q' appli/soignee/questions-au-comptable.html` | 12 (11 avant) |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| `entreesDuReleve`, `partsDesReglements`, `refusDuPaiement` (`src/lib/exigibilite-tva.ts`) | `git grep -n "neuf.date < facture.dateEmission" -- src` : 1, corrigé | `git grep -ln "entreesDuReleve\|partsDesReglements\|refusDuPaiement" -- src scripts \| wc -l` | `npx tsx scripts/test-exigibilite-tva.ts`, `test-tva-par-taux.ts`, `test-fec-au-hasard.ts` (1 500 dossiers, 0 écart), `test-dossier-trois-fichiers.ts` (31) : verts |
| la TVA figée en base (`drizzle/0255_tva_d_un_acompte.sql`, `paiements-facture.ts`) | `grep -n "insert(paiementsFacture)\|update(paiementsFacture)" src/server/repositories/paiements-facture.ts` : 8 lieux lus | `git grep -ln "paiementsFacture" -- src \| wc -l` | `npx tsx scripts/test-tva-d-un-acompte-db.ts` : vert deux fois ; la migration jouée sur une base habitée sous FORCE RLS (62 lignes gardées, rejouée sans erreur) |
| le FEC (`src/lib/fec-import.ts`) et le registre (`src/lib/dossier-du-comptable.ts`) | `git grep -n "ecartDesAcomptes" -- src` : l'écran et le dossier l'appellent | `git grep -ln "ecrituresDuDossier\|registreDesVentes" -- src scripts appli \| wc -l` | `npx tsx scripts/test-fec-acomptes.ts` (6), `test-dossiers-comptables-db.ts` (39), `test-ecritures-correctives.ts` (20) : verts |
| `INTITULES_PCG` : le 4191 | `grep -n '"4191"' src/lib/categories-comptables.ts` : 2, son compte et son intitulé | `git grep -ln "intituleDuCompte" -- src \| wc -l` | `npx tsx scripts/test-categories-comptables.ts` : vert (rouge avant, l'intitulé manquait) |
| Ma TVA et sa page par taux (`src/app/termines/tva/`) | `git grep -n "factureId" -- src/app/termines/tva` : la ligne sans facture n'est pas un lien | `npm run niveau` | regardés (`npm run voir -- /termines/tva --large`, `/termines/tva/collectee`) ; `npm run test:e2e -- --seulement "tva-au-paiement,…"` : 10 suites sur 10 |
| le dossier du comptable (`src/server/dossier-comptable.ts`, `ventes-du-dossier.ts`) | `git grep -n "lireFacturesEtAcomptes" -- src` : la caisse et le relevé lisent la même chose | `git grep -ln "composerLeDossier" -- src scripts \| wc -l` | PDF et FEC composés sur un acompte en espèces (530 850 €, 4191 750 €, 44571 100 €) ; `test-dossiers-comptables-e2e`, `pour-mon-comptable-e2e`, `sans-banque-la-suite-e2e` : verts |

## La revue indépendante

Le skill `revue-des-oublis`, une fois, à la fin du lot. Onze trouvailles.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| `node scripts/verifier-memoire.mjs` | 1. le document de retour manquait | écrit : ce fichier, `node scripts/verifier-memoire.mjs` |
| `git grep -n -i 'ecart' -- src/lib/fec-import.ts` | 2. l'écart d'une facture soldée par ses acomptes restait au 44574 | corrigé : `tvaDueALEmission` (`src/lib/dossier-du-comptable.ts`), écrit au FEC ; `npx tsx scripts/test-fec-acomptes.ts`, saboté : rouge |
| `drizzle/0255_tva_d_un_acompte.sql:17` lu à côté de `acomptesSansTvaFigee` | 3. un acompte d'avant 0255 se disait « sans devis » | corrigé : le compte ne prend que les chantiers sans devis parti (`lireLesDevisQuiFontFoi`) ; `npx tsx scripts/test-tva-d-un-acompte-db.ts`, saboté : rouge |
| `grep -n 'reglements\|acompte' src/lib/excel-du-dossier.ts` | 4. l'acompte absent de l'onglet « Ventes » | écarté : le registre liste des factures (`src/lib/dossier-du-comptable.ts`, `registreDesVentes`) ; « les ventes du dossier » du plan désignait `ventes-du-dossier.ts`, la phrase est corrigée (`docs/plan-acomptes-vague-2.md`) |
| `sed -n 3150,3170p src/server/repositories/factures.ts` | 5. le relevé jetait les entrées d'acompte de la règle pour les refaire | corrigé : `entreesDuReleve` rend l'acompte avec son entrée, le relevé la prend telle quelle (`src/server/repositories/factures.ts`, `assemblerReleve`) ; `npx tsx scripts/test-tva-d-un-acompte-db.ts` : vert |
| `grep -n 'function repartir' -A12 src/lib/tva-par-taux.ts` | 6. une seconde règle de prorata | corrigé : `partsDeLAcompte` passe par `ventilerParTaux` ; `npx tsx scripts/test-exigibilite-tva.ts` : vert (l'ordre des parts suit la page par taux) |
| `git grep -n 'reglementSaisiLe' -- HANDOVER.md ARCHITECTURE.md` | 7. quatre phrases de la documentation devenues fausses | corrigé : `HANDOVER.md`, `ARCHITECTURE.md` §696 et §756 (nouveau) |
| `git grep -n 'reglementsDuDossier' -- src` | 8. deux renvois vers l'ancien nom | corrigé : `src/lib/fec-import.ts:93`, `src/server/dossier-comptable.ts:371` |
| `git status --porcelain` | 9. un brouillon de script dans `scripts/` | supprimé : `git status --porcelain \| grep '??'` ne rend rien |
| `git diff -- scripts \| grep -c poserReglementRecu` | 10. les autres portes de la TVA figée n'étaient pas jouées | jouées : `npx tsx scripts/test-tva-d-un-acompte-db.ts`, section « Sur une facture en brouillon » (pose, correction, refus après l'arrêt, retrait puis remise) ; elle a trouvé que l'acompte retiré ne se remettait plus, corrigé à la règle (`refusDuPaiement`) |
| `npm run niveau` | 11. les écrans non regardés | regardés : `npm run voir -- /termines/tva --large`, `/termines/tva/collectee`, `/termines/comptable/apercu` ; le PDF du dossier lu par `pdftotext` |
| ce qu'elle n'a pas pu vérifier : le PDF du dossier, le chemin de la banque, la lettre au 411 d'une facture d'un dossier plus ancien, les suites et `tsc` | quatre points | le PDF lu par la session (`pdftotext`) : « Encaissé +850,00 € » sans ligne qui nomme l'acompte, écrit en point ouvert ; la banque : pas vérifié, c'est le lot 2 (le dossier qui porte la ligne ne s'arrête pas, `refusDuDossierCompose`) ; la lettre au 411 d'une facture rangée dans un dossier plus ancien : pas vérifié ; les suites et `npx tsc --noEmit` : joués par la session (« Les contrôles ») |

## Les contrôles

| Contrôle | Résultat |
|---|---|
| `npx tsc --noEmit` | 0 erreur |
| suites sans navigateur qui importent un module touché (120) | 118 vertes au premier passage, 2 rouges corrigées (`test-categories-comptables.ts` : l'intitulé du 4191 ; `test-dossiers-comptables-db.ts` : l'acompte du brouillon entre au jour reçu, l'attendu suit sa décision), vertes deux fois |
| les 31 d'entre elles qui touchent la TVA et le dossier, rejouées après la revue | 31 sur 31 vertes (`bash jouer2.sh`, une suite après l'autre sur la base montée) |
| suites navigateur (10 : acomptes, TVA, dossier, comptable) | 10 sur 10, avant et après la revue |
| les nouvelles suites, sabotées une fois | `test-exigibilite-tva` : 1 ✗ (motif), 1 ✗ (refus de remise) ; `test-fec-acomptes` : 2 ✗ (TVA de l'imputation), 1 ✗ (l'écart) ; `test-tva-d-un-acompte-db` : 7 ✗ (pas de TVA figée), 1 ✗ (le compte « sans devis »), 1 ✗ (la remise) |
| la migration 0255 sur une base habitée, sous FORCE RLS | 50 + 5 + 7 lignes gardées, colonnes nulles, `facture_id` facultatif, rejouée sans erreur |
| gardes du dépôt (`test-aucun-tiret`, `test-nom-cause`, `test-pas-de-pansement`, `test-pas-de-doublon`, `test-pas-de-code-mort`, `test-couches`, `garde-doublons.mjs`, et 6 autres) | 13 vertes |
| `npm run niveau` | niveau 3 (migration, argent) : `npm run verifier:avant-livraison` exigé, **pas joué** (« Pas de batterie ») |

## La mesure

| | |
|---|---|
| trouvé par la revue : 11 | 10 vraies et corrigées, 1 écartée ; la suite écrite pour la dixième a trouvé un défaut de plus (la remise d'un acompte retiré), corrigé |
| trouvé par le patron après livraison : 0 | |

## Ce qui reste ouvert, et qui le tranche

| Point | Qui |
|---|---|
| La poussée sur `main`, puis la batterie du niveau 3 | lui : son go |
| La question 12 (le 4191 et la reprise au 411) | sa comptable |
| Le PDF du dossier dit « Encaissé +850,00 € » sans ligne qui nomme l'acompte ; seul le FEC le détaille. Une apparence : une planche d'abord | lui, sur une planche ; ou la facture d'acompte du lot 3 le justifiera |
| La ligne de banque d'un acompte reçu avant sa facture reste « à justifier » | lot 2 |
| La facture d'acompte (la B, envoyée par « Envoyer à… ») | lot 3 |
| Un acompte noté avant la migration, retiré d'une facture émise, ne se remet toujours pas (« daté d'avant la facture ») : déjà le cas sur `main` (`git show origin/main:src/server/repositories/paiements-facture.ts`, `remettrePaiement`) | nous, s'il le rencontre : le noter de nouveau sur le chantier |
| Un avoir émis après coup peut rendre « soldée par ses acomptes » une facture dont le dossier est arrêté : l'écart se déclarerait alors au mois de l'émission, déjà rangé. Même famille que les retraits rétroactifs déjà écrits dans `TODO.md` | lui, si le cas se présente |
| Un devis qui justifie un acompte peut s'effacer avec son client tant qu'il n'est pas accepté ; la TVA figée garde son numéro | sa comptable, si la pièce est demandée |
