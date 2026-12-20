# Lot : « Facture acquittée » avant l'envoi, sur la même feuille à tuiles

**20 décembre 2026 : la batterie commune est jouée, verte (742 suites base, 262 suites navigateur), et ce lot est sur `main`** : `docs/lot-batterie-commune-20-decembre.md`.

20 décembre 2026, branche `lot/acomptes-notes` (sur le lot des acomptes notés, `docs/lot-acomptes-notes.md`). Niveau 3 : il part avec les deux lots de la branche, sur ton « oui » à la batterie. Rien n'est sur `main`.

## Le verdict, point par point

| Ce que tu as dit | Verdict | Où |
|---|---|---|
| « 2 oui met les 4 tuiles ici aussi » | **fait** : avant l'envoi, « Facture acquittée » ouvre la même feuille qu'après (« Solde », le net, Chèque, Virement, Espèces, Carte) ; le solde porte le moyen touché, plus jamais « virement » d'office | `ReglementsRecus.tsx`, `paiements-facture.ts` (`basculerAcquittee`) |
| « Non pour la batterie » | **pas lancée** : le lot reste sur sa branche | `TODO.md` |

## La demande

Mot pour mot, ta réponse du 20 décembre 2026 :

> 2 oui met les 4 tuiles ici aussi

La question 2 était : « avant l'envoi, « Facture acquittée » écrit encore « virement » d'office : les tuiles là aussi ? »

## Ce que la correction a supprimé

- le « virement » écrit d'office sur le solde d'un brouillon (`moyen: "virement"`, l'ancienne ligne 1128 de `paiements-facture.ts`) ;
- la condition `emise &&` de l'interrupteur, qui réservait la feuille à la facture partie ;
- la garde « pas de second solde » du brouillon (`!deja.some((g) => g.solde)`) : elle jetait la réponse de la feuille quand une ligne avait monté après un premier solde (trouvé par la revue) ;
- le second calcul du refus d'un moyen dans `refusDuMoyenTouche` (il recopiait la liste des tuiles) : une seule lecture, `lireLeMoyenTouche`, d'où le refus se déduit.

## Ce qui a été fait autrement, ou refusé

- **Allumer note ce qui reste, solde déjà noté compris**, comme `soldera` le fait après l'envoi. Un brouillon soldé dont une ligne monte s'éteint (le net n'est plus nul) ; rallumé, la tuile touchée note la différence avec son moyen. Éteindre retire tous les soldes.
- **« + Règlement reçu » pose encore « chèque » d'office**, corrigeable sur sa ligne (`ReglementsRecus.tsx:159`). La revue l'a vu ; ta réponse visait « Facture acquittée », je n'y ai pas touché et je te le pose (`TODO.md`, « à lui » 5).

## Les inventaires

| Liste | Commande | Nombre |
|---|---|---|
| fichiers du lot | `git diff --name-only cc366b4fb HEAD` | 16 |
| moyen « virement » écrit d'office | `git grep -n 'moyen: "virement"' -- src` | 0 |
| appels de l'action du solde | `git grep -n 'basculerAcquitteeAction(' -- src` | 2 appels (l'interrupteur, allumer et éteindre), sa définition, la preuve de la fiche |
| appels de `basculerAcquittee` | `git grep -n 'basculerAcquittee(' -- src scripts` | 20 : l'action, la définition, 18 dans trois suites base |
| lecteurs du moyen touché | `git grep -n 'lireLeMoyenTouche(\|refusDuMoyenTouche(' -- src` | 7 : les deux définitions, une dérivée de l'autre, et quatre portes du dépôt |
| écrans qui montent le bloc | `git grep -n '<ReglementsRecus' -- src` | 2 écrans (la facture, là où il remplit) et 2 preuves de fiche |
| fichiers qui nomment l'interrupteur | `git grep -ln 'facture-acquittee' -- scripts` | 5 |
| suites base jouées | `grep -ln "estUnMoyenPropose\|refusDuMoyenTouche\|REFUS_DU_MOYEN\|acomptes-facture\|paiements-facture\|basculerAcquittee" scripts/*.ts`, sans les suites navigateur, plus sept contrôles fixes | 38 |
| suites navigateur jouées | les deux qui touchent l'interrupteur, `git grep -ln 'facture-acquittee' -- 'scripts/*e2e*'` | 2 |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| l'interrupteur ouvre la feuille sur un brouillon | `git grep -n 'moyen: "virement"' -- src` : 0 ; `git grep -n 'moyen: "cheque"' -- src` : « + Règlement reçu », posé à toi | `git grep -n '<ReglementsRecus' -- src` : la facture et là où il remplit | `test-acompte-coche-e2e`, cas neuf du brouillon (rouge sur l'ancien écran, la feuille ne s'ouvrait pas ; vert après) ; `test-papier-facture-e2e` sur les deux écrans, feuille regardée |
| le dépôt refuse un solde sans moyen sur un brouillon | `git grep -n 'refusDuMoyenTouche(' -- src` : les trois autres portes refusaient déjà | `git grep -n 'basculerAcquittee(' -- src scripts` : l'action et trois suites base | `test-facture-acquittee-db` (rouge sur l'ancien code, « un solde a été noté sans moyen », puis vert), `test-acompte-par-la-banque-db`, `test-papier-facture-db` |
| allumer note ce qui reste, solde compris | `git grep -n 'facture.reste' -- src/server/repositories/paiements-facture.ts` : `soldera` le faisait déjà après l'envoi | `git grep -n 'solde: true' -- src` : l'écriture du brouillon, la feuille | `test-facture-acquittee-db`, cas neuf (rouge avant, « la tuile touchée n'a rien noté », puis vert) |
| une seule lecture du moyen touché | `git grep -n 'MOYENS_PROPOSES as' -- src` : une seule liste lue | `git grep -n 'lireLeMoyenTouche(\|refusDuMoyenTouche(' -- src` : quatre portes | les 38 suites base, `test-pas-de-doublon` |
| la fiche d'aide « Facture acquittée » | `git grep -n 'Après l.envoi aussi' -- src/lib/fiches-mode-emploi` | `git grep -n 'facture-acquittee' -- scripts/_questions-mode-emploi.ts` | `test-mode-emploi` |

## Les chiffres

- `npx tsc --noEmit` : 0 ;
- les 38 suites base (la commande des inventaires, plus `test-mode-emploi`, `test-boutons-pleins`, `test-pas-de-doublon`, `test-pas-de-pansement`, `test-pas-de-code-mort`, `test-chartes-lisibles`, `test-couches`) : **38/38**, code 0 et aucun ❌, avant la revue puis après ses corrections ;
- `test-facture-acquittee-db` : 12/12. Ses deux cas neufs ont été vus rouges sur l'ancien code (« un solde a été noté sans moyen de paiement, sur un brouillon » ; « la tuile touchée n'a rien noté : la facture n'est pas acquittée »), puis verts ;
- les deux suites navigateur qui touchent l'interrupteur (`test-acompte-coche-e2e`, `test-papier-facture-e2e`) : **2/2**, 23 cas. Le cas neuf du brouillon a été vu rouge sur l'ancien écran (la feuille ne s'ouvrait pas, 8 verts et 1 rouge), puis vert ;
- une passe navigateur est tombée avant son premier cas : mon script l'avait lancée sans les variables de l'atelier (`AUTH_SECRET` manquant, lu dans le journal du serveur). Rejouée avec elles : 2/2 ;
- regardé : la feuille « Solde » ouverte sur le brouillon, sur la facture (« 1 200,00 €, reçu aujourd'hui ») et là où il remplit (« 1 337,28 €, reçu aujourd'hui »), quatre tuiles.

## La revue indépendante

Jouée une fois sur le diff (`.claude/skills/revue-des-oublis`), avant ce document. Neuf trouvailles, relues dans le code.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| `ls docs/lot-acquittee-brouillon.md` | pas de document de retour, alors que le journal y renvoie | vrai, `ls docs/lot-acquittee-brouillon.md` ne trouvait rien : **corrigé**, ce document ; `node scripts/verifier-memoire.mjs` vert |
| `git grep -n 'paiementsFacture.solde' -- src` | un brouillon soldé dont le total monte : la feuille demande le moyen puis jette la réponse | vrai, lu à `paiements-facture.ts:1134` (`!deja.some((g) => g.solde)`), joué rouge par `test-facture-acquittee-db` : **corrigé**, la garde retirée |
| `grep -n "tuiles là aussi" TODO.md docs/lot-acomptes-notes.md` | la question restée ouverte dans deux lignes | vrai, `TODO.md:29` et `docs/lot-acomptes-notes.md:109, 203` : **corrigé**, barrées avec la date |
| `git grep -n 'refusDuMoyenTouche\|REFUS_DU_MOYEN' -- src` | le refus écrit deux fois, dans `refusDuMoyenTouche` et dans `basculerAcquittee` | vrai, `paiements-facture.ts:1111` : **corrigé**, `lireLeMoyenTouche` seule, le refus s'en déduit, `REFUS_DU_MOYEN` retiré |
| `git grep -n 'moyen: "cheque"' -- src` | « + Règlement reçu » écrit « chèque » d'office | vrai, `ReglementsRecus.tsx:159`, corrigeable sur sa ligne : **posé à toi**, hors de ta réponse (`TODO.md`) |
| `git diff -U0 -- scripts` | le journal disait trois suites base, il y en a deux | vrai : deux suites, quatre appels : **corrigé** dans `CHANGELOG.md` |
| `grep -n "facture partie passe par la même feuille" ARCHITECTURE.md` | l'architecture et trois commentaires ne parlaient que de la facture partie | vrai : **corrigé**, `ARCHITECTURE.md` §734 et §732, `ReglementsRecus.tsx`, `paiements-facture.ts`, `test-acompte-coche-e2e.ts` |
| `ls -la --time-style=full-iso /tmp/captures-atlas /tmp/atlas-vu` | la feuille du brouillon regardée sur aucun écran | vrai, `ls /tmp/captures-atlas` n'avait que la facture après la feuille : **corrigé**, une capture feuille ouverte dans chaque suite (`brouillon-feuille-du-solde.png`, `feuille-du-solde-la-ou-il-remplit.png`), regardées |
| `sed -n 498,507p 'src/app/chantiers/[id]/facture/ReglementsRecus.tsx'` | `!acquittee` vaut toujours faux dans la branche « éteindre » | vrai : **corrigé**, `false` écrit en clair |
| ce qu'elle n'a pas pu vérifier | les suites base rejouées après leur changement, le cas de `test-papier-facture-e2e` à la ligne 326, les contrôles de doublon, `tsc` | joués par la session après les corrections (`npx tsx` sur les 38 suites base, `npm run test:e2e -- --seulement` sur les deux suites navigateur, `npx tsc --noEmit`) : voir « Les chiffres » |

## La mesure

- trouvé par la revue : 9 (9 vraies : 8 corrigées, 1 posée à toi)
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert

| Point | Qui tranche |
|---|---|
| 1. la batterie, puis `main`, pour les lots de la branche | **toi** : ton « oui » |
| 2. « + Règlement reçu » pose « chèque » d'office : les tuiles là aussi ? | **toi** |
