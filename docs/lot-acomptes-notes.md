# Les acomptes se notent au fil du chantier, et la banque les note par la même porte

**20 décembre 2026 : la batterie commune est jouée, verte (742 suites base, 262 suites navigateur), et ce lot est sur `main`** : `docs/lot-batterie-commune-20-decembre.md`.

Sa planche du 19 décembre 2026 (`appli/soignee/acomptes-au-fil-du-chantier.html`,
`docs/lot-acomptes-au-fil-du-chantier.md`), codée en deux vagues sur
`lot/acomptes-notes`. Niveau 3 : rien n'est sur `main`, la batterie attend son
« oui ». **Ce lot part avec `lot/acompte-decoche`, jamais l'un sans l'autre** :
il corrige la migration 0237 de ce lot-là dans son propre fichier (elle n'est
jamais passée), et le code de l'un suppose le schéma de l'autre.

## Le verdict

| Sa demande | Verdict | Ce qui le fonde |
|---|---|---|
| noter tous les acomptes d'un chantier de six mois, au fur et à mesure | **fait** (vague 1) : « Les acomptes » dans la feuille du chantier au planning, la liste et son total, « Noter un acompte » (montant, jour, quatre tuiles), sans limite ; un acompte touché se corrige, « Retirer cet acompte » l'enlève | `src/app/planning/AcomptesDuChantier.tsx`, `noterAcompteDuChantier` (`paiements-facture.ts:948`) ; `test-acomptes-notes-e2e`, `test-acomptes-notes-db` (16 cas) |
| « à partir d'où on a accès à la rubrique » | **fait, en partie** : la porte est la feuille du chantier, au planning, sur un de ses jours. Un chantier déjà dans « Terminés » s'ouvre sur sa facture (`ListeTermines.tsx:823`), où « Les acomptes » n'est pas. Une autre place se dessine d'abord | `PortesDuChantier.tsx` ; ci-dessous, « Ce qui reste ouvert » |
| « l'acompte que j'ai noté n'apparaît pas » sur la facture | **fait** (vague 1) : « Créer la facture » les reprend cochés, chacun à son jour et son moyen, le net baisse d'autant | `porterLesAcomptesNotes` (`paiements-facture.ts:1051`) ; e2e « SA REMARQUE » |
| « il faut qu'il soit noté en tant que chèque » : la remise de chèque | **fait** (vague 3) : le moyen se lit dans le libellé (« REMISE CHEQUE », « REM CHQ », « VERSEMENT ESPECES », « REMISE CB », « VIR ») ; la carte s'appelle « Chèque déposé » ; le `moyen: "virement"` écrit d'office par la banque est retiré | `moyenDuLibelle` (`rapprochement-bancaire.ts:139`), `laLigneDeLaBanque` (`virement-en-mots.ts:90`), `moyenDuVirement` (`banque.ts:229`) |
| la même remise soldée depuis Ma TVA | **fait** (après la revue) : « Payé par » part du moyen lu dans le libellé, et le moyen choisi passe à la confirmation | `EnAttenteDePaiement.tsx:122`, `:142`, `:604` ; `test-tva-virement-de-la-banque-e2e` (trois cas neufs) |
| un libellé qui ne dit pas le moyen | **fait** : « Oui » ouvre les quatre tuiles, rien ne se note avant la tuile | `ReponseVirement.tsx:144` ; e2e « une ligne qui ne dit pas son moyen » |
| « C'est le chèque noté le 19 décembre sur son chantier ? », « Relié au chèque noté. Il ne compte pas deux fois. » | **fait** : tout règlement noté qui attend sa ligne est une cible, à son montant seulement ; « Oui » s'y relie ; relié, son montant ne se change plus | `acomptesQueLaBanqueAttend`, `questionDuDejaNote`, `confirmerAcompte`, `refusDuMontantApporte` (`paiements-facture.ts:791`) ; e2e « SA PLANCHE » |
| « C'est l'acompte 30 % du devis de M. Aubert ? », « Noté en chèque le 16 juillet, sur le chantier de M. Aubert. » | **fait** : avant la facture, « Oui » note l'acompte sur son chantier par la même écriture que le planning ; il est dans la liste et le total | `noterAcompteDuDevisDans` puis `noterSurLeChantier` (`paiements-facture.ts:919`), `faitPourLAcompte` ; e2e « noté par la banque, il est au planning » |
| « Oui aucune limite d'accompte sur un devis ou sur une facture » | **fait pour les acomptes notés** ; **pour le devis, fait le 20 décembre (vague 4)** après sa planche (« La B ») : `ACOMPTES_MAX` retiré, le quatrième porte son mot | `paiements_facture_acompte_rang_connu` : `>= 1` (0237) ; `docs/lot-acomptes-quatrieme-et-plafond.md` |
| Ma TVA compte les acomptes le mois où ils sont reçus | **pas fait, bloqué** : Ma TVA et le dossier du comptable (FEC) lisent la même source ; le traitement au régime des débits se décide avec son comptable | `lireFacturesAvecPaiements` ; `TODO.md` |

## Ce que la correction a supprimé

- **Le second chemin de la banque avant la facture** : le virement qui attendait
  à part sur l'acompte du devis (`virements_recus.acompte_devis_id`), recopié en
  règlement à la naissance de la facture (`porterLesAcomptesRecus`). Retirés,
  avec leur clé, leur index unique, leur déclencheur
  (`acompte_efface_rend_son_virement`) et la clé composite d'`acomptes_devis`.
  **Dans la migration 0237 elle-même**, qui n'est jamais passée sur `main`
  (`.claude/rules/migrations.md`) : une 0239 qui les défaisait a été écrite,
  puis repliée dans 0237 et 0238.
- **La remise à zéro du virement écrite dans le code** (`virementRedevientQuestion`) :
  remplacée par un déclencheur en base (`reglement_parti_rend_son_virement`),
  qui vaut pour toutes les portes, la fermeture d'un compte comprise.
- **Le moyen « virement » d'office** sur un « oui » de la banque (`confirmerDans`,
  `confirmerAcompte`), et dans Ma TVA la condition `moyen === "virement"` qui
  envoyait une remise soldée en chèque par l'autre chemin, sans la banque.
- **« Virement reçu » écrit en dur** dans la carte de l'accueil et dans Ma banque :
  le titre vient de la même table que la raison.
- **Le refus de relier une remise à un règlement sans facture** (`relierLaRemise`).
- **Le plafond de trois du rang en base** (0237 posait `BETWEEN 1 AND 3`, 0238 le
  levait) : une seule contrainte, `>= 1`, dans 0237.
- **La vérification du moyen recopiée dans `cocherAcompte`** : une seule règle,
  `refusDuMoyenTouche` (`acomptes-facture.ts:45`), pour les trois portes.
- **La lecture de l'échéancier recopiée dans `cocherAcompteDans`**
  (`lirePromesseDuDevis` puis `echeancierDevis`) : `acomptesDuDevis`, la lecture
  qui existait.
- L'export de `pieceDuVirement`, qui n'a plus d'appelant hors de son fichier.

## Ce qui a été fait autrement, et pourquoi

- **« Mr. Aubert »** et non « M. Aubert » de la planche : la forme de ses
  papiers depuis le 13 août (`avecCivilite`, migration 0037).
- **« Noté en carte », « en virement »** : les mots du moyen viennent de
  `LIBELLES_MOYEN`, comme partout.
- **La raison d'une remise dit « sur la remise »** (« Pas de numéro sur la
  remise, mais le montant et le nom correspondent. ») : l'écran disait « sur le
  virement » pour un chèque. La planche ne montrait pas de raison sur cette
  carte ; la ligne existe à l'écran, son mot est corrigé, sa place gardée.
- **Les tuiles s'ouvrent dans la carte**, sous la question : la planche ne
  dessinait pas cet état ; c'est la pièce du planning et de la facture
  (`TuilesDuMoyen`), sans mot de plus.
- **Un règlement de brouillon sans rang est aussi une cible** de la remise :
  une seule règle pour tout ce qui attend sa ligne.
- **Le numéro du devis reste quand le devis n'a pas de client** (« du devis
  n° 2026-000035 »).
- **Le moyen touché passe avant celui du libellé** (`moyenDuVirement`,
  `banque.ts:229`) : chaque écran montre d'abord celui du libellé, et ce qu'il
  touche ensuite est sa correction.
- **Au dossier du comptable, une ligne reliée à une facture encore en brouillon
  attend son émission** (`pour-mon-comptable.ts:192`) : « émise par Cause » ne
  se dit que vrai.

## La demande

« Très bien code ça pas de batterie » (19 décembre 2026, devant les captures du
chemin), sur la planche dont ses messages du même jour sont la source :

> « Ok, donc ça c'est un problème parce que il faut qu'il soit noté en tant que
> chèque. Et comment on peut faire pour l'ajouter avant la facture? Si c'est un
> chantier qui dure sur 6 mois, il faut pouvoir noter tous les acomptes. Il y en
> aura peut-être 5 ou 6. Il faut les noter au fur et à mesure. »
>
> « lorsque je note un acompte et qu'après je veux créer la facture, l'acompte
> que j'ai noté n'apparaît pas. Est-ce normal? Et à partir d'où on a accès à la
> rubrique pour noter les acomptes? »
>
> « Oui aucune limite d'accompte sur un devis ou sur une facture »

## Les inventaires

Tirés du lot tel qu'il est commité ; `<les 33 modules>` est la liste de la
deuxième ligne, chemins sans extension.

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot contre `main` | `git diff --name-only origin/main...HEAD \| wc -l` | 63, dont 13 de `lot/acompte-decoche` (`git diff --name-only lot/acompte-decoche...HEAD \| wc -l` : 50) |
| modules de code touchés | `git diff --name-only origin/main...HEAD \| grep -E "^src/.*\.tsx?$"` | 33 : 13 écrans, 2 composants, 8 règles de `src/lib/`, 10 du serveur |
| suites de base qui importent un module touché | `grep -lE "\"\.\./(<les 33 modules>)\"" scripts/*.ts \| grep -v e2e` | 161 : 156 suites, 5 outils (`_devis-et-facture`, `_entreprise-en-regle`, `_simulation-du-dossier`, `capturer-liste-clients`, `capturer-tva`) |
| tests de migration du lot | `ls scripts/test-migration-023[78]-base-habitee.ts` | 2 |
| suites navigateur qui importent un module touché | `grep -lE "\"\.\./(<les 33 modules>)\"" scripts/*e2e*.ts` | 21 |
| suites navigateur qui ouvrent un écran touché | `grep -lE "termines/tva\|reglages/banque\|termines/comptable\|carte-virement\|porte-acomptes\|Ouvrir le chantier" scripts/*e2e*.ts` | 27 ; avec la ligne d'avant, 43 suites distinctes |
| suites navigateur qui ouvrent le planning ou la facture, hors des 43 (le lot touche `PlanningClient`, `PortesDuChantier`, `ReglementsRecus`) | `grep -lE "/facture\b\|facture-pdf" scripts/*e2e*.ts` et `grep -lE "[\"/]planning" scripts/*e2e*.ts`, moins les 43 | 49 suites, et un outil (`_facture-neuve-e2e`) |
| le niveau du lot | `npm run niveau` | 3 : une migration, l'argent |
| migrations au-dessus de 0236, sur `main` et les 15 branches les plus récentes | `git ls-tree --name-only <branche> drizzle/ \| grep -E "02[3-9][0-9]_"` | 2 fichiers 0237 sur deux branches : `0237_acompte_coche` (la nôtre, poussée le 19 décembre à 20 h 39) et `0237_total_d_un_achat_jamais_negatif` (`claude/upbeat-allen-64a5tk`, 21 h 59) ; aucun sur `main` |
| ce qui écrit un moyen « virement » d'office | `grep -rn 'moyen: "virement"' src` | 1 : « Facture acquittée » sur un brouillon (`paiements-facture.ts:1128`), laissé (ci-dessous) ; fait le 20 décembre (`docs/lot-acquittee-brouillon.md`) |
| ce qui change un règlement déjà écrit | `grep -rn "update(paiementsFacture)" src` | 3 : `:772` (`majReglementRecu`) et `:1017` (`corrigerAcompteDuChantier`), gardés par `refusDuMontantApporte` ; `:1068` (`porterLesAcomptesNotes`), qui ne touche pas au montant |
| ce qui efface un règlement dans le code | `grep -rn "delete(paiementsFacture)" src` | 1 : `retirerPaiementDans` ; plus les cascades (facture, entreprise) et la fermeture, tenues par le déclencheur |
| les appels du « oui » d'un écran | `grep -rn "confirmerVirementAction(" src \| grep -v "export async"` | 4, dans 2 écrans : la carte (accueil et Ma banque, `ReponseVirement.tsx:109`, `:144`), Ma TVA (`EnAttenteDePaiement.tsx:142`, `:606`) |
| les lecteurs des questions de la banque | `grep -rn "questionsDesVirements(" src` | 2 : l'accueil (`server/banque/questions.ts:52`), Ma banque (`reglages/banque/page.tsx:336`) |
| les portes qui vérifient un moyen touché | `grep -rn "refusDuMoyenTouche(" src \| grep -v "export function"` | 3 : `cocherAcompte`, `noterAcompteDuChantier`, `corrigerAcompteDuChantier` |
| le mode d'emploi qui décrit la carte | `grep -rn "banque-virement-recu" src scripts` | 3 : 1 fiche, 2 questions |
| « Virement reçu » écrit dans le code | `grep -rn "\"Virement reçu\"" src` | 4 : le titre de la carte (`virement-en-mots.ts:91`), la catégorie du relevé du comptable (`couleurs-comptable.ts:31`), la note interne d'un règlement de la banque (`banque.ts:659`), une preuve du mode d'emploi |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| 0237 sans le lien du virement à l'acompte, rang `>= 1` | `grep -rn "acompte_devis_id\|acompteDevisId" src scripts` : 0 | `lot/acompte-decoche`, dont le code lisait `acompte_devis_id` : ce lot le remplace (`git diff --name-only lot/acompte-decoche...HEAD` : 50) | `npx tsx scripts/test-migration-0237-base-habitee.ts` (8) ; **les deux lots partent ensemble** |
| 0238 : la contrainte du « oui » élargie au règlement, le déclencheur `reglement_parti_rend_son_virement` | `grep -rn "delete(paiementsFacture)" src` : 1 | `grep -rn "retirerPaiementDans(" src \| grep -v "async function"` : 5 ; les cascades d'une facture, d'une entreprise, la fermeture d'un compte | `test-migration-0238-base-habitee` (11, deux entreprises sous FORCE RLS ; sans le déclencheur la fermeture est refusée, vu rouge), `test-fermeture-compte-db` (28) |
| le « oui » avant la facture note sur le chantier | `grep -rn "noterSurLeChantier(" src \| grep -v "async function"` : 2 (le planning, la banque) | `grep -rn "confirmerAcompte(" src \| grep -v "async function"` : 1 | `test-acompte-par-la-banque-db`, `test-acomptes-notes-e2e`, `test-acompte-coche-e2e` (le virement reçoit la facture à sa naissance) |
| `relierLaRemise` accepte un règlement sans facture | `grep -rn "sansRemise(" src \| grep -v "function sansRemise"` : 5 | `grep -rn "relierLaRemise(" src \| grep -v "async function"` : 1, le check-up du dossier du comptable | `test-pour-mon-comptable*`, `test-dossier-*` parmi les 156 |
| le titre et la raison de la carte (`laLigneDeLaBanque`) | `grep -rn "\"Virement reçu\"" src` : 4, trois laissés (inventaire) | `grep -rn "questionsDesVirements(" src` : 2 | `test-virement-en-mots` (27), `test-banque-db` (14), `test-mode-emploi` (rouge à la vague 3 : la fiche citait l'ancienne phrase ; corrigée, 39/39) |
| le moyen touché passe avant le libellé (`moyenDuVirement`) | `grep -rn "moyenDuLibelle(" src \| grep -v "export function"` : 2 | `grep -rn "confirmerVirementAction(" src \| grep -v "export async"` : 4 | `test-tva-virement-de-la-banque-e2e` (5 cas, dont 3 neufs, vus rouges sur l'ancien code), `test-acompte-par-la-banque-db` |
| Ma TVA : « Payé par » part du moyen de la banque, le moyen choisi passe à la confirmation | `grep -rn "moyen === \"virement\"" src` : 0 | `grep -rln "EnAttenteDePaiement" src` : 4 | `test-tva-virement-de-la-banque-e2e` |
| l'avertissement des espèces sous « Les acomptes » | `grep -rn "especesAuDelaDuPlafond(" src \| grep -v "export function"` : 5 | `grep -rn "<PlafondDesEspeces" src` : 7 | `test-acomptes-notes-e2e` (le cas neuf, vu rouge avant) |
| le moyen touché vérifié (`refusDuMoyenTouche`) | `grep -rn "MOYENS_PROPOSES" src` : 17, la liste des tuiles ; aucune autre vérification | `grep -rn "refusDuMoyenTouche(" src \| grep -v "export function"` : 3 | `test-acomptes-notes-db` (16 ; le cas neuf vu rouge, la règle neutralisée) |
| le montant d'un règlement apporté par la banque gardé (`refusDuMontantApporte`) | `grep -rn "update(paiementsFacture)" src` : 3, les deux qui changent un montant sont gardés | `grep -rn "majReglementRecu(\|corrigerAcompteDuChantier(" src \| grep -v "async function"` : 2 | `test-acompte-par-la-banque-db` (cas neuf, vu rouge au chantier et sur la facture séparément) |
| le dossier du comptable : « émise par Cause » sur une facture émise seulement | `grep -rn "virementsRecus.factureId" src` : 2, une seule jointure | `grep -rn "lignesDuReleve(" src \| grep -v "async function"` : 5 | `test-acompte-par-la-banque-db` (vu rouge sans la jointure), les suites `pour-mon-comptable` parmi les 156 |
| le contrôle des écritures déclarées, coupé à la déclaration suivante | `grep -n "sansCommentaires(" scripts/test-ecritures-declarees.ts` : 1 découpage | `grep -rn "SANS_DECLARATION" scripts/test-ecritures-declarees.ts` : la liste qu'il tient | `npx tsx scripts/test-ecritures-declarees.ts` (son auto-contrôle vu rouge sur l'ancien découpage ; une seule action trouvée, déclarée) |
| « Les acomptes » dans la feuille du chantier (vague 1) | `grep -rn "<AcomptesDuChantier" src` : 4 | `grep -rln "PortesDuChantier" src` | `test-acomptes-notes-e2e`, `test-salarie-planning-lecture-seule-e2e` (un salarié ne voit pas la porte) |
| la facture qui naît reprend les acomptes notés (vague 1) | `grep -rn "porterLesAcomptesNotes(" src \| grep -v "async function"` : 1 | la naissance d'une facture (`factures.ts`) | `test-acomptes-notes-e2e` « SA REMARQUE », `test-papier-facture-e2e` |

## La revue indépendante

Le skill `revue-des-oublis`, une fois, sur le lot avant ces corrections : seize
trouvailles (quinze, et une de sa liste de ce qu'elle n'a pas pu vérifier).

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| l'arrêt du dossier du comptable avec un acompte reçu avant sa facture (`pour-mon-comptable.ts:97`) | la ligne de la banque reste « à justifier » jusqu'à l'émission ; un dossier qui en a une ne s'arrête pas | **vrai, laissé** : lu `ligneAJustifier` (`pour-mon-comptable.ts:97`), `refusDuDossierCompose` (`src/lib/pour-mon-comptable.ts:702`), son appel (`src/server/dossier-comptable.ts:357`). L'écriture d'un acompte avant sa facture (sa TVA, son compte) est la question posée à son comptable (vague 2) ; elle tranche aussi celle-ci. Pas joué en base |
| Ma TVA devant une remise de chèque (`EnAttenteDePaiement.tsx`) | « Payé par » partait de « virement », et la remise soldée en chèque passait par l'autre chemin, sans la banque | **corrigé** : `EnAttenteDePaiement.tsx:122`, `:142`, `:604` ; `test-tva-virement-de-la-banque-e2e`, trois cas vus rouges puis 5/5 |
| un chantier de six mois au troisième mois (`onglet-chantier.ts:56`, `ListeTermines.tsx:823`) | il passe dans « Terminés », dont la porte ouvre la facture, où « Les acomptes » n'est pas | **vrai en partie, laissé** : lu `ListeTermines.tsx:823` et `:863` ; la porte reste le jour du chantier au planning. Une autre place se dessine d'abord (`CLAUDE.md` §3 bis) : à lui |
| la limite de trois acomptes du devis (`acomptes-devis.ts:54`) | toujours là | **déjà dit pas fait** : planche d'abord (`devis.ts:642`) |
| les écrans regardés (`npm run voir`) | le document ne disait pas lesquels | **corrigé** : les captures des suites navigateur (`/tmp/captures-atlas`) sont nommées dans « Les tests » ; `npm run voir` pas joué ici (le serveur de développement n'a pas tourné pendant les suites) |
| les inventaires (`grep -lE ... scripts/*.ts`) | 121 et 123 pour une même liste ; une question du mode d'emploi oubliée ; le motif des suites navigateur incomplet | **corrigé** : chaque liste refaite depuis le diff (ci-dessus) ; `grep -rn "banque-virement-recu" src scripts` : 3 |
| « Virement reçu » chez le comptable (`couleurs-comptable.ts:31`) | une remise de chèque y est rangée sous « Virement reçu » | **écarté** : lu `couleurs-comptable.ts:31`, c'est le nom de la catégorie de toute entrée du relevé, pas le moyen d'un règlement ; le renommer change six écrans et le PDF du comptable. À lui (`TODO.md`) |
| les espèces au-delà de 1 000 € (`especesAuDelaDuPlafond`) | la facture prévient, « Les acomptes » non | **corrigé** : `AcomptesDuChantier.tsx:176` ; `test-acomptes-notes-e2e`, cas vu rouge avant |
| le moyen reçu du navigateur (`noterAcompteDuChantier`) | un moyen hors des tuiles s'écrivait | **corrigé** : `refusDuMoyenTouche` (`acomptes-facture.ts:45`), trois portes ; `test-acomptes-notes-db`, cas vu rouge |
| le montant d'un règlement relié à la banque (`corrigerAcompteDuChantier`, `majReglementRecu`) | il se changeait, la ligne de la banque gardant l'autre | **corrigé** : `refusDuMontantApporte` (`paiements-facture.ts:791`) ; `test-acompte-par-la-banque-db`, vu rouge des deux côtés |
| la lecture de l'échéancier (`grep -rn "echeancierDevis(" src`) | recopiée dans `cocherAcompteDans` | **corrigé** : `acomptesDuDevis` ; `npx tsx scripts/test-pas-de-doublon.ts` vert |
| les commentaires (`acomptes-facture.ts`, `virement-en-mots.ts`) | deux commentaires détachés de leur fonction | **corrigé** : `acomptes-facture.ts:45` et suivantes, `virement-en-mots.ts:155` |
| le contrôle des écritures déclarées (`test-ecritures-declarees.ts`) | `lireAcomptesDuChantierAction` passait parce que le contrôle lisait la fonction suivante | **corrigé à la racine du contrôle** : le découpage s'arrête à la déclaration suivante, son auto-contrôle vu rouge avant ; l'action déclarée `LIT` |
| les renvois de `TODO.md` (`devis.ts:623`, `paiements-facture.ts:1114`) | des lignes qui ont bougé | **corrigé** : `devis.ts:642`, `paiements-facture.ts:1128` |
| la mémoire du dépôt (`ARCHITECTURE.md` §735) | `surUneFacture` et la règle « un règlement peut n'avoir aucune facture » absents | **corrigé** : §735, avec le moyen touché et le montant gardé (`grep -n "surUneFacture\|refusDuMontantApporte" ARCHITECTURE.md` : `:42554`, `:42573`) |
| la jointure du relevé du comptable (`pour-mon-comptable.ts:192`) | une facture en brouillon passait pour « émise par Cause » | **corrigé** : `eq(factures.statut, "emise")` ; `test-acompte-par-la-banque-db`, vu rouge sans |
| ce qu'elle n'a pas pu vérifier | le check-up du comptable devant un acompte sans facture ; l'acompte d'un autre montant quand celui du devis est décoché ; Ma TVA ; les numéros de migration des autres branches | **lus** : le check-up n'apparie que les lignes `ligneAJustifier` aux `reglementsARemettre` (`remisesDesReglements`, `src/lib/pour-mon-comptable.ts:330` ; son appel, `src/server/repositories/pour-mon-comptable.ts:571`), rien de faux ; l'acompte d'un autre montant n'a pas de rang par construction (`rangDeLAcompteNote`, `paiements-facture.ts:910`) ; Ma TVA : vague 2 ; les numéros : `git ls-tree` ci-dessus, **0237 pris deux fois** (`TODO.md`, « avant `main` ») |

## Les tests

| Suite | Résultat |
|---|---|
| les 156 suites de base qui importent un module touché, et les 2 tests de migration | 157 jouées par un seul passage (`repository-tests` oubliée de la liste, jouée ensuite : 8/8) : les 157 à code 0, aucun « ❌ » dans leurs journaux (`grep -l "❌" suites-v4-logs/*.log \| wc -l` : 0) |
| dont `test-acompte-par-la-banque-db` | 0 échec, deux cas neufs |
| dont `test-acomptes-notes-db` | 16, un cas neuf |
| dont `test-virement-en-mots` | 27 |
| dont `test-migration-0237-base-habitee`, `test-migration-0238-base-habitee` | 8, 11 |
| dont `test-ecritures-declarees` | tous les cas, auto-contrôle compris |
| les gardes (`pas-de-doublon`, `pas-de-pansement`, `pas-de-code-mort`, `couches`, `chartes-lisibles`, `chiffre-dans-la-case`, `aucune-fleche`, `nom-cause`, `une-seule-recherche`, `numeros-migrations`) | vertes |
| les 43 suites navigateur | 42/43 du premier coup. `test-anneau-vers-devis-e2e` rouge, un cas sur sept (la dictée : l'annonce de préparation restée vide 60 s) ; rejouée seule deux fois, 7/7 et 7/7. Déjà rouge puis verte au rejeu sur un autre lot (`docs/lot-planning-tout-ensemble.md:68`) ; elle n'emploie du lot que `devis.ts`, dont le changement (`lirePromesseDuDevis`, les devis qui font foi) est de `lot/acompte-decoche` |
| les 49 suites des écrans planning et facture | 45/49 du premier coup. Rejouées sans la suite qui les précédait : `test-fiche-securite-e2e`, `test-travaux-a-la-main-e2e`, `test-page-figee-au-retour-e2e` vertes deux fois (3/4 puis 3/3). Les deux premières prennent « le chantier le plus récent » de la base, et `test-equipes-par-jour-e2e`, jouée avant elles, venait d'en créer un (« Huit jours … ») qu'elles ne trouvent pas au planning : un défaut d'ordre entre suites, hors du lot. `test-travaux-a-faire-e2e` reste rouge, seule aussi : un cas sur treize (« le compte dit « 2 travaux » »). **Rejouée sur le commit de `main` d'où le lot part (`ef6e3852a`, copie propre `_temoin-de-main.mjs`), même base : rouge, même message.** Ce rouge existait avant le lot ; sa cause n'est pas trouvée (`TODO.md`) |
| `npx tsc --noEmit` | code 0 |

Les écrans vus par les suites navigateur, captures dans `/tmp/captures-atlas` :
la carte « Chèque déposé », les tuiles sur « Oui », la remise reliée, la feuille
du chantier et sa liste, la facture née avec ses acomptes, Ma TVA.

La base d'épreuve de la session (`atlas_test`) a été reconstruite depuis les
migrations corrigées : `_migrations` s'arrête à 0238, la colonne
`acompte_devis_id` n'existe pas, le déclencheur est posé.

## La batterie

Pas jouée : « pas de batterie ».

## La mesure

- trouvé par la revue : 16
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert

| Point | Qui le tranche |
|---|---|
| la batterie (niveau 3), puis `main`, **avec `lot/acompte-decoche`** | lui : son « oui » |
| **le numéro 0237 pris deux fois** (la nôtre et `claude/upbeat-allen-64a5tk`) : celle qui arrive la seconde sur `main` se renumérote, aucune n'a tourné chez lui ; `test-numeros-migrations` le refuse dans la batterie | la session qui livre |
| Ma TVA qui compte un acompte le mois où il est reçu, et le FEC avec elle ; et l'arrêt d'un dossier qui attend la facture d'un acompte (un chantier de six mois retient les dossiers de ses mois) | son comptable, puis nous |
| la place de « Les acomptes » pour un chantier déjà dans « Terminés » | ~~lui, sur une planche~~ sa réponse du 20 décembre, « 2. Oui » : sur la facture à créer, fait (`docs/lot-acomptes-quatrieme-et-plafond.md`) |
| le 4e acompte du devis (son nom, son papier), puis `ACOMPTES_MAX` levé | ~~une planche d'abord, puis lui~~ sa réponse du 20 décembre, « La B » : fait (`docs/lot-acomptes-quatrieme-et-plafond.md`) |
| « Facture acquittée » sur un brouillon écrit encore « virement » d'office (`paiements-facture.ts:1128`) | ~~lui : les tuiles là aussi ?~~ sa réponse du 20 décembre, « met les 4 tuiles ici aussi » : fait (`docs/lot-acquittee-brouillon.md`) |
| « Virement reçu », catégorie du relevé du comptable, pour une remise de chèque (`couleurs-comptable.ts:31`) | lui |
| une remise reliée à un règlement d'une **facture** (pas d'un acompte) avec un libellé muet demande le moyen pour rien : la question d'une facture ne sait pas qu'un règlement l'attend | nous, `TODO.md` |
| la note interne d'un règlement de la banque dit « Virement reçu : » pour une remise (`banque.ts:658`, déjà sur `main`) ; aucun écran ne la lit | nous, `TODO.md` |
