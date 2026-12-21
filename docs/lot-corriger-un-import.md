# Corriger un import avant de ranger (21 décembre 2026)

Sur sa branche, avec les lots qui attendent la même batterie. Pas de batterie jouée : il l'a dit (*« code pas de batterie »*).

## Le verdict

| | Verdict | Ce que la correction a supprimé | Fichier |
|---|---|---|---|
| 1. La croix | **Devant chaque pièce lue** (client lu, sans nom, « devis ou facture ? ») : la pièce est barrée à sa place, « Remettre » la rend, les comptes et le bouton suivent. Au rangement, elle est effacée, fichier par la file de purge ; tout retiré, le bouton dit « Retirer N documents » et l'envoi part | les copies de « l'envoi vide part » et de « effacer des pièces, puis leurs fichiers en file », remplacées par `reduireLEnvoi` et `effacerDesPiecesDans` | `src/app/clients/importer/ImporterTableau.tsx`, `src/server/repositories/pieces-importees.ts` |
| 2. Le crayon, *« toute les infos nom adresse num »* | **Nom, adresse et numéro**, une case par adresse lue ; seul ce qu'il change part. Taper un nom propose ses clients ; en toucher un reprend son nom et son numéro ; la carte dit « Déjà client » ou « Nouveau client » pendant la frappe. Le serveur rejoue la même règle (`lignesCorrigees`) | les « noms tapés » à part (`tapes`, `nomTape`) : le nom d'une pièce sans nom est le champ `nom` de la même correction | `src/lib/import-tableau.ts`, `src/app/clients/importer/actions.ts`, `src/app/api/pieces-importees/tableau/route.ts` |
| 3. *« supprimer le client en même temps »* | **« Supprimer aussi <le client> »**, décochée, sur la confirmation d'une pièce qui est tout ce que sa fiche porte ; cochée, la fiche part avec elle, sort du journal de navigation, et Vos clients s'ouvre | le dessin de la case « J'ai sauvegardé ces documents ailleurs », devenu `Bascule`, que les deux cases emploient | `src/app/clients/[id]/PieceDuDossier.tsx`, `src/server/repositories/donnees-client.ts`, `src/components/atlas/FeuilleSuppressionClients.tsx` |
| Au-delà de trente clients | **« Et N autres clients » les montre**, touchée (le geste des factures en attente) : cachés, ils n'avaient ni croix ni crayon | rien : la phrase reste, à sa place | `ImporterTableau.tsx` (`montrer-les-autres`) |
| L'e-mail | **Pas lu à l'import**, donc rien à corriger : il s'ajoute sur la fiche | rien | `src/lib/fiches-mode-emploi/fonctionnement.ts` (`reserve`) |
| Ce que dit le devis ou la facture (sa règle : *« les infos des devis ou facture ne doivent pas pouvoir ce modifier »*) | **Ne se corrige pas** : numéro, date, montant, objet, adresse du chantier et genre restent ce que la pièce dit ; le serveur refuse tout autre champ que le nom, l'adresse et le numéro | rien : le code le faisait déjà ; un cas de suite le tient désormais | `src/lib/import-tableau.ts` (`correctionRecue`, `lignesCorrigees`), `scripts/test-import-tableau.ts` |

## Ce qui a été fait autrement que la planche, et pourquoi

- **Les noms proposés** suivent la règle de toute l'appli, le début d'un mot (`clientsProposes`, sa demande du 20 septembre 2026). La planche proposait « M. Bernard » dès l'ouverture pour « M. Bernardin » mal lu ; ici il apparaît quand les lettres en trop sont effacées. Une règle à part pour l'import serait un second sens du même geste. Il l'a gardée (*« 1 garde »*).
- **Tout retiré**, le bouton dit « Retirer N documents » au lieu de s'éteindre : l'envoi retiré doit partir, sinon il revient à chaque ouverture de l'import (constaté en figeant la planche).
- **Un client renommé va à sa lettre** après « Valider », comme le serveur le rangera.
- **Pas de nouvelle planche** : il l'a dit.

## La demande

> 1 oui / 2 oui / 3 rajouter un bouton cliquable supprimer le client en même temps

> Parfait juste il faut pouvoir modifier toute les infos nom adresse num etc le reste tout est bon, pas besoin de nouvelle planche corrige juste ça et code pas de batterie

Ses réponses aux questions du document :

> 1 garde
> 2 non seulement les infos du client celle qui crée sa fiche, les infos des devis ou facture ne doivent pas pouvoir ce modifier
> 3 ok
>
> Pas de batterie

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du code (le lot) | `git diff --name-only e6450101a~1 e6450101a` | 21 |
| fichiers des corrections de la revue (hors ce document) | `git status --short \| grep -v lot-corriger-un-import \| wc -l` | 18 |
| tables qui visent un client | `psql … -Atc "SELECT count(DISTINCT conrelid) FROM pg_constraint WHERE confrelid='clients'::regclass AND contype='f'"` | 8 (`CE_QU_UNE_FICHE_PORTE` : les 6 hors `envois_pieces` et `pieces_importees`, comparées par `test-pieces-importees-db.ts`) |
| écrans atteints par la branche | `npm run niveau` (ligne « Écrans atteints », comptée) | 87 |
| fichiers qui emploient `planDeRangement` | `git grep -lw planDeRangement -- src scripts` | 10 |
| fichiers qui emploient `effacerClientDans` | `git grep -lw effacerClientDans -- src scripts` | 4 |
| suites base qui passent par `effacerClient` | `git grep -lw effacerClient -- 'scripts/test-*'` | 9 |
| fichiers qui emploient `FeuilleSuppressionClients` (hors mode d'emploi) | `git grep -lw FeuilleSuppressionClients -- src scripts` | 5 |
| suites navigateur qui touchent la feuille de suppression | `git grep -lE "supprimer-les-clients\|sauvegarde-ailleurs\|confirmer-suppression" -- 'scripts/test-*e2e*'` | 5 |
| appels de `reduireLEnvoi` (définition comprise) | `git grep -n "reduireLEnvoi(" -- src` | 4 |
| écrans regardés | captures `/tmp/claude-0/…/vu` et `vu3` (scripts `regarder.mjs`, `regarder2.mjs`, `regarder3.mjs`) : `/clients/importer`, la fiche `/clients/[id]` et sa feuille, `/clients` | 3 |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| `planDeRangement` prend les corrections ; `Lecture` perd `devis` et `factures` | `git grep -nE "lecture\.(devis\|factures)" -- src scripts` : 0 | `git grep -lw planDeRangement -- src scripts` : 10 | `npx tsx scripts/test-import-tableau.ts` (0 échec), `test-import-pieces.ts` ✅, `test-import-tableau-db.ts` (5 ✓), `test-pieces-importees-db.ts` ✅ |
| `rangerEnvoiSelonLePlan` efface les retirées ; `reduireLEnvoi` règle aussi `attendues` | `git grep -n "delete(piecesImportees)\|effacerDesPiecesDans(" -- src/server` : 4 ; deux touchent un envoi pas rangé, les deux passent par `reduireLEnvoi` (`annulerRangement`, le rangement) ; les deux autres effacent des pièces rangées, dont l'envoi n'attend plus rien | `git grep -n "reduireLEnvoi(" -- src` : 3 appelants (`fermerEnvoi`, le rangement, `annulerRangement`) | `npx tsx scripts/test-pieces-importees-db.ts` ✅ (le cas neuf, et l'annulation d'un tableau, vus rouges sans la mise à jour d'`attendues`) |
| `effacerClientDans` passe par `effacerDesPiecesDans` | `git grep -n "insert(fichiersAPurger)" -- src/server` : 12 ; pour une pièce importée effacée, une seule (`pieces-importees.ts:195`) ; `pieces-importees.ts:801` remplace le fichier d'une pièce redressée (§739), `donnees-client.ts:524` les photos et notes du client, les autres d'autres tables | `git grep -lw effacerClientDans -- src scripts` : 4 (dont `fermeture-compte.ts`, `dossiers-arrosage.ts`) | `test-fermeture-compte-db.ts` (29), `test-fermeture-compte.ts` (42), `test-retention-effacement.ts` (23), `test-acompte-par-la-banque-db.ts` (24), `test-acomptes-notes-db.ts` (19), `test-avance-immediate-db.ts` (16), `test-coordonnee-de-cet-envoi-db.ts` (11), `test-dossiers-arrosage-db.ts` (10), `test-liens-dans-l-entreprise-db.ts` (7), `test-rapprochement-client-db.ts` (10), `test-achat-retenu-db.ts` (6) : 0 échec |
| `FeuilleSuppressionClients` : `Bascule`, et `aussi` | `git grep -n "aria-pressed" -- src/components/atlas/FeuilleSuppressionClients.tsx` : les deux cases passent par `Bascule` | `git grep -lw FeuilleSuppressionClients -- src scripts` : 5 | `npm run test:e2e -- --seulement "importer-pieces,fiche-client-e2e,facture-client-supprime,retrait-ne-revient-pas,supprimer-du-planning"` : 6/6 suites, 65 ✓, 0 ✗ |
| `PieceDuDossier` : « Supprimer aussi », puis le journal | `git grep -n 'router.replace("/clients")' -- src/app` : 2, les deux après `oublierCetEcran` | `git grep -ln "PieceDuDossier" -- src/app` : 4 ; le composant n'est monté que par `RegistresDuDossier`, sur la fiche (`api/clients/[id]/dossier` n'en prend qu'un type homonyme) | `test-importer-pieces-e2e.ts` (« Supprimer aussi », le journal vu rouge sans `oublierCetEcran`), `test-retour-fiche-client-e2e.ts` ✓ |
| `ImporterTableau` : croix, crayon, cases d'adresse, état pendant la frappe, « Et N autres clients » | `git grep -nE "slice\(0, (MONTRES\|QUELQUES)\)" -- src/app` : 2, chacun avec son geste pour montrer le reste | `npm run niveau` : `/clients/importer` | `test-importer-pieces-e2e.ts` : chaque cas neuf vu rouge sur le code dégradé, puis vert |
| `suppressionDeLaPiece` : `avecLaFiche` | rien d'autre ne dit la phrase de la pièce : `git grep -n "part avec sa fiche" -- src` : 3 (la facture, le devis, la preuve du mode d'emploi) | `git grep -lw suppressionDeLaPiece -- src scripts` : 6 | `npx tsx scripts/test-documents-du-client.ts` (0 échec) |
| Le mode d'emploi | `git grep -n "clients-corriger-import\|clients-supprimer-piece-importee" -- src/lib` : 2 fiches | `scripts/_questions-mode-emploi.ts` | `npx tsx scripts/test-mode-emploi.ts` (39, 0 échec) ; `docs/assistant-questions-reponses.md` régénéré (578 questions) |

Les gardes : `npx tsc --noEmit` propre ; `test-pas-de-doublon` ✅, `test-pas-de-pansement` ✅, `test-pas-de-code-mort` ✅, `test-couches` ✅, `test-nom-cause` ✅, `test-aucune-fleche` ✅, `test-aucun-tiret` ✅, `test-chartes-lisibles` (17, 0 échec), `test-boutons-pleins` (5, 0), `test-chiffre-dans-la-case` (6, 0), `test-une-seule-recherche` ✅, `test-todo-sans-titre-menteur` ✅.

## La revue indépendante

Le skill `revue-des-oublis`, sur le diff du lot et sa demande. Douze trouvailles, chacune relue dans le code.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| 1. le même défaut ailleurs : `git grep -n 'delete(piecesImportees)'`, `git grep -n 'delete(envoisPieces)'`, les trois appelants de `partSiVide` comparés | **trouvaille 1** : retirer des pièces sans rien ranger laissait `attendues` à l'ancien compte (« 1 sur 3 », puis « Envoi interrompu », et l'import ne reprenait plus la pièce restée) | corrigé à la racine : `reduireLEnvoi` règle `attendues` pour ses trois appelants, `fermerEnvoi` et `annulerRangement` perdent leur copie (lu `pieces-importees.ts:159-182`, `:472-475`, `:688-696`) ; cas neuf de `test-pieces-importees-db.ts`, vu rouge |
| 1 bis. `git grep -n 'oublierCetEcran\|router.replace("/clients")' -- src/app/clients` | **trouvaille 3** : après « Supprimer aussi », la fiche effacée restait au journal de navigation | corrigé : `oublierCetEcran`, comme `SupprimerCeClient.tsx:69` ; contrôlé dans `test-importer-pieces-e2e.ts`, vu rouge |
| 2. les appelants et écrans non joués : `npm run niveau`, `git grep -l` sur chaque export touché | **trouvaille 12** : la route du tableau avec corrections, la croix d'une pièce « devis ou facture ? », le crayon d'une pièce sans nom, « Retirer N documents » et les noms proposés n'étaient joués par aucune suite | corrigé : trois cas de `scripts/test-importer-pieces-e2e.ts` neufs ou complétés (un tableau à deux adresses corrigé puis rangé, un PDF sans genre et un sans nom, les propositions et l'état), chacun vu rouge ; les suites base et navigateur des appelants jouées (section du dessus) |
| 2 bis. `grep -n 'MONTRES\|autres.length > 0' src/app/clients/importer/ImporterTableau.tsx` | **trouvaille 2** : au-delà de trente clients, aucun ne se montrait, donc ni croix ni crayon | corrigé : « Et N autres clients » les montre, touchée (le geste de `EnAttenteDePaiement.tsx:462`) ; contrôlé dans le cas des trente et un, vu rouge |
| 3. une liste sans sa commande : les comptes d'`ARCHITECTURE.md` §741 rejoués, la commande de `TODO.md` | **trouvaille 11** : la commande des `Promise.all` du `TODO.md` sans son nombre | corrigé : `git grep -n -A3 "Promise.all(\[" -- src/server \| grep "tx\."` rend 18 lignes dans 8 fichiers, écrit dans `TODO.md` |
| 4. les écrans touchés non regardés : `ls /tmp/atlas-vu` | **trouvaille 8** (en partie) : aucun inventaire ne les disait regardés | corrigé : les écrans regardés sont dans « Les inventaires » ; captures `vu3` relues (`regarder3.mjs`) : la phrase en or, le trente-deuxième montré, deux cases d'adresse, « Déjà client » pendant la frappe, aucune erreur |
| 5. la mémoire : `node scripts/verifier-memoire.mjs`, `grep -n 'reste ouvert' docs/lot-supprimer-une-piece-importee.md` | **trouvailles 8 et 9** : ce document manquait ; `docs/lot-supprimer-une-piece-importee.md` et `docs/lot-planche-corriger-un-import.md` disaient encore ouvert ce que ce lot code | corrigé : ce document ; les deux autres barrés avec leur date (lu `docs/lot-supprimer-une-piece-importee.md:75`, `:98-102`), leurs pages régénérées |
| 6. les règles de `CLAUDE.md` : `git grep 'lecture\.devis'`, les couches, les tirets | **trouvaille 10** : `Lecture.devis` et `Lecture.factures` n'étaient plus lus que par une suite (code mort) | corrigé : retirés de `Lecture`, de `lireLignes` et de la branche des PDF ; la suite compte sur les lignes (lu `import-tableau.ts:541-597`, `test-import-tableau.ts:202-203`) |
| 7. ce que sa demande voulait, phrase par phrase, contre `appli/scripts/corriger-un-import/composer.mjs` | **trouvaille 5** : la planche faisait suivre « Déjà client » à la frappe, le code après « Valider » | corrigé : `rapprocherClient`, la règle du rangement, sur ce qu'il tape (lu `composer.mjs:107`, `import-tableau.ts:741`) ; contrôlé, vu rouge |
| 7 bis. « modifier toute les infos nom adresse num etc » contre `ImporterTableau.tsx:722` | **trouvaille 6** : un nom à deux adresses n'avait pas de case d'adresse ; le « etc » n'est pas tenu pour la pièce | l'adresse : corrigé, une case par adresse lue, chacune sur ses pièces (contrôlé, vu rouge). Le « etc » : ce qui est au client se corrige ; ce qui est à la pièce (numéro, date, montant, objet, adresse du chantier) non, **question à lui** (`TODO.md`) |
| 7 ter. `sed -n 323,338p src/lib/rapprochement-client.ts` contre le `proposer` de la planche | **trouvaille 4** : « M. Bernard » ne se propose pas pour « M. Bernardin » mal lu | écarté de ce lot, **question à lui** : la règle de toute l'appli (début d'un mot, sa demande du 20 septembre) contre la planche ; deux règles pour un geste seraient un doublon (lu `rapprochement-client.ts:307-338`, `composer.mjs:67-70`). Le geste des propositions est désormais joué par une suite |
| 7 quater. `grep -n 'Rien à ranger' appli/scripts/corriger-un-import/composer.mjs` | **trouvaille 7** : tout retiré, la planche éteint le bouton, le code dit « Retirer N documents » | écarté avec sa raison, écrite dans « fait autrement » : l'envoi retiré doit partir, sinon il revient à chaque ouverture (lu `ImporterTableau.tsx:183-190`, `pieces-importees.ts:472-475`) |
| ce qu'elle n'a pas pu vérifier | les suites (interdites à la revue) ; ce que la session a joué ; un onglet ouvert pendant un déploiement qui enverrait encore `tapes` | les suites : jouées par la session (sections du dessus). L'onglet : la route ne lit que `decisions.corrections` (`route.ts:79-84`) ; un vieil onglet qui envoie `tapes` range le tableau sans ses noms tapés : ces lignes ne se rangent pas, la réponse les compte (`sansNom`), et le tableau se réimporte. Pas vérifié ici sur un vrai déploiement |

## La mesure

- trouvé par la revue : 12
- trouvé par le patron après livraison : 0

## Les contrôles, en chiffres

- `npx tsc --noEmit` : propre.
- `test-import-tableau.ts` : 0 échec (dont sa règle 2 : vue rouge quand le serveur accepte un montant, et quand la règle recopie la correction entière) ; `test-import-pieces.ts` ✅ ; `test-documents-du-client.ts` : 0 échec ; `test-mode-emploi.ts` : 39, 0 échec.
- `test-pieces-importees-db.ts` ✅ (6 cas neufs) ; `test-import-tableau-db.ts` : 5 ✓ ; les onze suites base des appelants : 0 échec.
- Navigateur, 6 suites : 6/6, 65 ✓, 0 ✗.
- Vus rouges sur le code dégradé, puis restaurés (`cmp`) : la règle (le numéro ignoré, la retirée gardée : 3 ✗) ; la base (`chantiers` ôté de la liste, les retirées gardées : 5 ✗ ; `attendues` non réglé : 2 ✗) ; le navigateur (l'adresse du crayon non envoyée ; « Supprimer aussi » ignorée ; l'état pendant la frappe ; le journal ; le trente et unième ; les deux cases d'adresse : chacun rouge à son endroit).

## Ce qui reste ouvert, et qui le tranche

| | Qui tranche |
|---|---|
| ~~La batterie~~ : jouée le 21 décembre avec la fusion des sessions 2, 3 et 8 (744 suites base sur 745, 264 navigateur sur 264, le rouge venu de la fusion et corrigé) ; la seconde, après les corrections de la revue de la fusion, verte aussi (745 sur 745, 264 sur 264) ; sur `main` le 21 décembre : `docs/lot-fusion-sessions-2-3-8.md` | ~~lui, son feu vert à la seconde~~ : donné, *« Oui mais pas de 3 eme batterie ! »* |
| ~~Les noms proposés : la règle de toute l'appli, ou l'étendre~~ | tranché : *« 1 garde »* |
| ~~Son « etc » : corriger aussi ce qui est à la pièce~~ | tranché : *« seulement les infos du client celle qui crée sa fiche, les infos des devis ou facture ne doivent pas pouvoir ce modifier »* ; le code le faisait déjà (`src/lib/import-tableau.ts`, `correctionRecue`), un cas de `scripts/test-import-tableau.ts` le tient, vu rouge des deux côtés |
| Un avertissement de `pg` au chargement de l'import (*« Calling client.query() when the client is already executing a query »*), constaté en chemin, d'avant ce lot : deux requêtes en même temps sur une transaction, sans effet aujourd'hui, refusé par `pg@9` | accepté (*« 3 ok »*) : un lot à part, depuis `main`, après la batterie de la branche (`TODO.md`) |
