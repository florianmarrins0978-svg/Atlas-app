# Son métier, et la ligne de l'hivernage réservée aux métiers du jardin (27 décembre 2026)

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| « Mets-le à la création du compte » | **fait** : une question juste après le nom de l'entreprise, « 6 sur 21 », qui se passe | `src/lib/creation-compte.ts` (la question `metier`, `reponsesPassees`), `src/app/creer-un-compte/page.tsx` ; `test-creation-compte.ts`, `test-creer-son-compte-e2e.ts` |
| « un bandeau déroulant avec paysagiste, élagueur, jardinier et tu mets tous les autres métiers artisans. Tu les nommes tous. » | **fait** : 235 choix nommés, les trois du jardin en tête, quatre familles, « Autre métier » en dernier ; le même bandeau dans Mon entreprise, sous le nom | `src/lib/metiers.ts`, `src/components/atlas/reglages/BandeauDesMetiers.tsx` ; `test-metiers.ts`, `test-metier-de-l-entreprise-e2e.ts` |
| « Faut la resserve au paysagiste et Elageur », « Oui pour le jardinier 2 oui » | **fait** : la ligne « Ajouter son hivernage » pour un paysagiste, un élagueur, un jardinier, et pour un compte qui n'a pas répondu ; aucune pour un autre métier, mais la question d'un devis accepté reste | `porteDeLHivernage(su, metier)`, `src/lib/hivernage.ts` ; `test-hivernage.ts`, `test-metier-db.ts`, la fiche regardée en plombier puis sans métier |
| « Je veux des teste en base réel […] avec plusieurs situation » | **fait** : 18 cas sous `atlas_app`, sur une base montée : la création du compte (six saisies), Mon entreprise (cinq), deux entreprises, la fiche d'un client arrosé selon trois métiers, une entreprise née hors de la porte, l'export ; et 15 autres suites en base, toutes vertes | `scripts/test-metier-db.ts` ; « Les tests » |
| « rien n'ai passer ailleurs » | **joué** : les appelants de chaque fonction touchée, 16 suites en base, 33 suites navigateur en deux séries ; un rouge intermittent trouvé dans une suite voisine (les dossiers d'arrosage), mesuré, corrigé dans le test | « Ce que chaque modification peut casser ailleurs », « Les tests » |
| « pas de doublon pas de rustine » | **fait** : une seule liste des métiers, un seul bandeau, une seule liste déroulante, un seul style de titre doré, la règle de « Passer » hors de l'écran | « Ce que la correction a supprimé » |
| « Corrige à chaque problème et revérifie » | **fait** : onze trouvailles de la revue, un rouge de ma propre suite et un rouge intermittent de la suite des dossiers d'arrosage, corrigés puis rejoués | « La revue indépendante », « Les tests » |

## Ce que la correction a supprimé

- `appli/scripts/metier-de-l-entreprise/metiers.mjs` : la liste de la planche. La planche lit désormais celle de l'appli (`src/lib/metiers.ts`) ; garder les deux aurait fait deux listes qui divergent au premier métier ajouté.
- `appli/scripts/metier-de-l-entreprise/verifier-metiers.mjs` : son contrôle contre la NAFA vit dans `scripts/test-metiers.ts`, sur une copie du fichier officiel (`scripts/fixtures/nafa-rev2.csv`), et se joue avec les autres suites.
- La liste déroulante recopiée trois fois, dans `ChampFormeJuridique.tsx`, `ChampFinDExercice.tsx` et `ChampTelephone.tsx` (la boîte, le cadre des lignes, la ligne entourée) : les trois, et le métier, passent par `ListeDeroulante` ; les deux premières et le métier par `BandeauDeroulant` (le bouton, le chevron, l'état ouvert). Les copies avaient déjà divergé : des lignes de 44 points pour l'indicatif, 46 pour les autres. **Les lignes de l'indicatif font désormais 46 points** : seul changement visible de cette fusion.
- Dix copies du style des titres dorés en petites capitales (`AvanceImmediateDeLaFacture`, `AvanceImmediateDuClient`, `banque/page`, `facture-electronique/page`, `GrillesPrixClient`, `CatalogueClient`, `FeuilleDesCategories`, `Organigramme` deux fois, `LePlanDuJardin`) : elles lisent `styleTitreDePaquet`, comme les titres de paquet et les familles du bandeau. Leur style calculé, mesuré dans le navigateur, est le même qu'avant.
- Dans « Passer » de la création du compte, le cas particulier de l'attestation, et la règle elle-même dans l'écran : `reponsesPassees` (`src/lib/creation-compte.ts`) couvre l'attestation et le métier.
- Sur la fiche, la seconde lecture de l'entreprise (l'avance immédiate la relisait) : une seule, avec le reste.
- Dans `scripts/test-dossiers-arrosage-e2e.ts`, la lecture faite à l'instant où l'adresse change : à cet instant l'écran d'attente du dossier est posé, et le test comptait zéro version une fois sur deux. Il compte désormais sur l'écran du dossier ; et le compte « supprimé, plus dans la liste », qui aurait réussi sur l'écran d'attente sans rien lire, attend l'écran de la liste.

## Ce qui a été fait autrement, et pourquoi

- **La carte de la fiche reste montée sans la ligne.** Retirer la ligne à un plombier aurait aussi retiré la question qu'un devis accepté « arrosage automatique » pose d'elle-même, si la carte restait attachée à la ligne. Sa planche dit le contraire (« Un devis accepté qui dit « arrosage automatique » lui pose quand même la question ») : `ArrosageDuClient` se monte dès que l'état d'arrosage est lu, et sa question de ligne devient `null`.
- **Un nom hors de la liste est refusé par le serveur**, pas seulement absent de l'écran : une action serveur reçoit ce qu'on lui envoie, et un nom inconnu ne se reconnaîtrait jamais par la règle de la ligne.
- **Aucune contrainte CHECK en base** sur la liste : ajouter un métier demanderait une migration à chaque fois ; la règle vit dans `src/lib/metiers.ts` (`CLAUDE.md` §3), et l'écriture n'a que deux portes, qui l'appliquent toutes deux.
- **Le bandeau refermé revient au milieu de l'écran**, comme sur sa planche (`scrollIntoView({ block: "center" })`). J'avais écrit « au plus près » : il se collait alors au bord du haut, son libellé caché, et ma suite l'a vu (y = -0,4).
- **Pas de recherche dans la liste**, **pas de métier sur « Tout est prêt »**, **pas de geste pour revenir à « pas répondu »** dans Mon entreprise : sa planche n'en avait pas, et chacun change ce qu'un écran montre. Laissés à lui (`TODO.md`).

## La demande

> Très bien code ça et
> Vérifie qu'il n'y a pas de doublon pas de rustine tout soit corriger à la racine
> Je veux des teste en base réel pour vérifier avec plusieurs situation que tout fonctionne et rien n'ai passer ailleurs
> Corrige à chaque problème et revérifie que ça fonctionne

Sur sa planche (`appli/soignee/metier-en-bandeau.html`, `docs/lot-planche-metier-en-bandeau.md`), née de *« Mets-le à la création du compte et mets un bandeau déroulant avec paysagiste, élagueur, jardinier et tu mets tous les autres métiers artisans. Tu les nommes tous. »*, et de ses réponses d'avant : *« Faut la resserve au paysagiste et Elageur mais comment faire ? »*, puis *« Oui pour le jardinier 2 oui »* (la ligne pour le jardinier aussi ; un compte qui n'a pas répondu la garde).

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot | `git diff --name-only 2809351bd HEAD` | 53 |
| écrans atteints par la branche (les trois lots) | `npm run niveau` | 88 |
| métiers du bandeau | `node --input-type=module -e 'import {METIERS} from "./src/lib/metiers.ts"; console.log(METIERS.length)'` | 235 |
| activités de la NAFA, et celles que la liste couvre | `npx tsx scripts/test-metiers.ts` | 490, dont 376 couvertes |
| appelants de `porteDeLHivernage` dans l'appli | `grep -rn "porteDeLHivernage(" src \| grep -v "export function"` | 1 : `src/app/clients/[id]/page.tsx` |
| appelants de `mettreAJourEntreprise` dans l'appli | `grep -rln "mettreAJourEntreprise(" src` | 10 fichiers |
| appelants de `creerSonCompte` | `grep -rln "creerSonCompte(" src scripts` | 18 : 2 dans `src/`, 16 suites |
| écrans qui montent la carte de l'hivernage | `grep -rn "<ArrosageDuClient" src` | 1 |
| titres dorés en petites capitales recopiés | `git grep -nE 'colors.or, letterSpacing: "0.12em"\|letterSpacing: "0.12em", color: colors.or' 2809351bd -- src`, puis la même sur le lot | 11 avant, 1 après (`styleTitreDePaquet`, lu par 11 fichiers) |
| listes qui s'ouvrent sous une ligne de réglage | `git grep -n 'overflow-hidden rounded-\[10px\]' 2809351bd -- src`, puis sur le lot | 3 avant (forme, fin d'exercice, indicatif), 1 après (`ListeDeroulante`) ; les 9 autres lignes sont des vignettes, des cases et la liste des prix d'achat d'un devis (fond de carte, lignes sur deux niveaux, rien d'entouré), lues |
| chevrons « bas » dans l'appli | `grep -rn 'nom="bas"' src` | 8 ; 1 dans `BandeauDeroulant`, les autres sont une liste native, des dépliants, des accordéons, la pastille de l'indicatif, lus |
| fiches du mode d'emploi qui parlent de la ligne ou du métier | `git grep -n "Ajouter son hivernage\|Votre métier" -- src/lib/fiches-mode-emploi` | 2 : `clients-hivernage`, `reglages-metier` (neuve) |
| suites navigateur qui touchent les écrans du lot | `grep -ln "Forme juridique\|fin-d-exercice\|bandeau-metier\|question-hivernage\|porte-hivernage\|creer-un-compte\|reglages/identite" scripts/*-e2e.ts` | 14 |
| lectures qui ne s'attendent pas, juste après un changement d'adresse, dans les suites navigateur | le balayage `awk` sur `scripts/*-e2e.ts` (une lecture `count`, `isVisible`, `evaluate` ou `all` dans les trois lignes qui suivent un `waitForURL`, sans attente entre les deux) | 13 lignes dans 9 suites, chacune lue (« Ce que chaque modification peut casser ailleurs ») |
| suites navigateur des écrans dont le titre doré a changé de source | `grep -ln "AvanceImmediate\|/catalogue\|reglages/banque\|reglages/prix\|facture-electronique\|clients/\${" scripts/*-e2e.ts`, et `grep -ln "Indicatif\|organigramme\|dossiers-arrosage\|paysage/arrosage" scripts/*-e2e.ts` | 28, et 6 |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| `entreprises.metier`, migration 0270 (texte, nullable, sans défaut) | `grep -rn "FORCE ROW LEVEL SECURITY" drizzle/ \| grep entreprises` : aucune ; la migration n'écrit aucune ligne (`ADD COLUMN IF NOT EXISTS`) | `grep -rn "entreprises\.metier\|metier:" src/server` : le schéma, les deux dépôts ; l'export lit la ligne entière (`exporterEntreprise`) | `DATABASE_URL="$DATABASE_ADMIN_URL" npm run db:migrate` puis `information_schema.columns` : nullable, sans défaut ; `npx tsx scripts/test-metier-db.ts` (l'export porte « Maçon ») |
| `porteDeLHivernage(su, metier)` | `grep -rn "METIERS_DU_JARDIN" src` : une seule définition, une seule lecture | `grep -rn "porteDeLHivernage(" src scripts` : la fiche, `test-hivernage.ts`, `test-hivernage-db.ts`, `test-metier-db.ts` | `npx tsx scripts/test-hivernage.ts` (rouge d'abord, 2 échecs, puis vert) ; `npx tsx scripts/test-hivernage-db.ts` (23 cas) ; `test-metier-de-l-entreprise-e2e` (6 cas) |
| la fiche : une lecture de l'entreprise, la carte montée sans la ligne | `git grep -c "getEntreprise(ctx)" -- 'src/app/**/page.tsx'` : aucune autre page ne la lit deux fois (lu par la revue) | `grep -rn "<ArrosageDuClient" src` : 1 | `test-fiche-client-e2e`, `test-porte-de-l-hivernage-e2e`, `test-hivernage-devis-accepte-e2e`, `test-metier-de-l-entreprise-e2e` : verts ; la fiche regardée (`npm run voir`) en plombier puis sans métier |
| `metierEnBase` et `MetierInconnuError` à l'écriture | `grep -rn "SiretMalFormeError" src/app` : le même chemin de refus, rendu en valeur de retour (`actions.ts`) | `grep -rln "mettreAJourEntreprise(" src` : 10 fichiers, aucun autre n'envoie `metier` (`grep -rn "metier" src/app --include=actions.ts`) | `npx tsx scripts/test-metier-db.ts` (Astronaute refusé, la valeur gardée ; le téléphone changé laisse le métier) ; `npx tsx scripts/test-identite-entreprise.ts` (9), `npx tsx scripts/test-reglages-repo.ts` (14) |
| `creerSonCompte` : le métier dans la saisie | `grep -n "metierEnBase" src/server/repositories/creation-compte.ts` : contrôlé avant toute écriture ; `grep -n "creerSonCompte(saisie" src/app/creer-un-compte/actions.ts` : l'action passe la saisie entière | `grep -rln "creerSonCompte(" src scripts` : 18 | `npx tsx scripts/test-metier-db.ts` (six cas, dont le refus sans compte créé) ; les 13 autres suites en base qui l'appellent, vertes (« Les tests ») |
| la question `metier` et la règle de « Passer » (`reponsesPassees`) | `grep -n "question.champs\|question.attestation" src/app/creer-un-compte/page.tsx` : l'écran ne garde que la photo à oublier | `grep -rln "questionsApplicables\|totalAnnonce\|reponsesPassees" src scripts` | `npx tsx scripts/test-creation-compte.ts` (25, dont « Passer », rouge sur la règle cassée exprès) ; `npx tsx scripts/test-recapitulatif-compte.ts` (7) ; `test-creer-son-compte-e2e` (Plombier choisi, passé, le retour montre le bandeau vide, puis Élagueur jusqu'à la base) |
| `BandeauDeroulant` et `ListeDeroulante` (forme juridique, fin d'exercice, métier, indicatif) | `git grep -n 'overflow-hidden rounded-\[10px\]' -- src` : plus aucune copie de la liste | `grep -rln "BandeauDeroulant\|BandeauDesMetiers\|ListeDeroulante" src` : 8 fichiers | `test-forme-juridique-e2e` (neuve, 4 cas), `test-fin-d-exercice-e2e`, `test-barre-enregistrer-e2e`, `test-envoi-whatsapp-e2e` (l'indicatif), `test-metier-de-l-entreprise-e2e`, `test-creer-son-compte-e2e` : verts ; les trois listes ouvertes regardées |
| `styleTitreDePaquet` | `git grep -n 'letterSpacing: "0.12em"' -- src` : les 6 autres sont gris, rouille ou blancs, d'autres voix | `grep -rln "styleTitreDePaquet" src` : 11 fichiers | style calculé mesuré dans le navigateur sur `/catalogue`, `/reglages/banque`, `/reglages/prix`, `/reglages/facture-electronique`, `/reglages/identite` : le même partout ; `test-catalogue-mes-mots-e2e`, `test-cases-reglables-e2e`, `test-acces-comptable-e2e`, `test-corriger-chez-la-comptable-e2e`, `test-arrosage-e2e`, `test-dossiers-arrosage-e2e` (rouge intermittent, rejoué sur `main`, plus bas). L'organigramme et les deux avances immédiates : pas vérifié à l'écran (la démo n'a ni équipe à titrer ni déclaration SAP) ; un `<p>` hérite déjà de la police du corps (`src/app/globals.css:94`) |
| `test-dossiers-arrosage-e2e.ts` : compter sur l'écran du dossier, pas sur l'adresse | les 13 lignes du balayage, lues et mesurées. Mesurées sur la version bâtie de la branche (une copie de la suite qui dit ce que l'écran montre à l'arrivée) : l'écran d'un dossier arrive sur son attente 5 fois sur 8 ; la liste des dossiers, rendue à chaque arrivée (6 sur 6 : trois depuis l'outil, trois après une suppression) ; les trois lectures de `test-acces-comptable-e2e.ts` (lignes 194, 324, 362), rendues 9 fois sur 9. Écartées à la lecture : `test-envoi-client-e2e.ts:162` et `:199` (le lien est posé hors de l'arbre React, avant le départ, son commentaire le dit), `test-anneau-vers-devis-e2e.ts:224` et les trois suites de la dictée (les questions vivent sur l'écran de la dictée, `src/app/chantiers/[id]/DevisDepuisDictee.tsx` : une fois l'adresse changée, elles ne peuvent plus paraître), `test-geste-retour-e2e.ts:66` (il mesure le geste, pas le contenu), `test-retrait-ne-revient-pas-e2e.ts:127`, `test-tva-au-paiement-e2e.ts:272`, `test-tva-calculette-e2e.ts:121` (une attente les précède déjà) | `grep -rln "dossiers-arrosage-e2e" scripts package.json` : un seul autre fichier, `scripts/test-garde-fusion-main.ts:433`, qui la cite en commentaire ; le lanceur la prend par son nom | `npx tsx scripts/test-dossiers-arrosage-e2e.ts`, 5 fois sur la version bâtie : 8 sur 8 à chaque fois (avant : rouge 3 fois sur 5 à ce cas) ; une copie qui attend deux versions rougit, « 1 !== 2 » : le cas lit l'écran rendu ; puis `npm run test:e2e -- --seulement "dossiers-arrosage,arrosage-e2e"` : 2 suites sur 2, la suite des dossiers 8 sur 8 |
| le mode d'emploi : la ligne réservée, « Votre métier » | `git grep -n "Ajouter son hivernage" -- src/lib/fiches-mode-emploi` : une seule fiche l'enseigne | `npx tsx scripts/test-mode-emploi.ts` relit chaque preuve dans le code | `npx tsx scripts/test-mode-emploi.ts` : 39 sur 39 (deux rouges d'abord : une fiche sans question, et ma phrase dont « ne » et « que » remontaient l'hivernage sur une question de lien ; reformulée) |
| la liste de la planche retirée, la planche sur `src/lib/metiers.ts` | `grep -rn "metiers.mjs\|verifier-metiers" . --include=*.md --include=*.mjs --include=*.ts` : plus que l'histoire des documents de la planche, annotée | `appli/scripts/metier-de-l-entreprise/composer-bandeau.mjs` seul | `node appli/scripts/metier-de-l-entreprise/composer-bandeau.mjs` : l'import se résout (arrêt sur ses arguments manquants) ; `node scripts/verifier-memoire.mjs` vert |

Et partout : `npx tsc --noEmit` à 0, ESLint à 0 sur les fichiers du lot ; `test-pas-de-doublon`, `garde-doublons`, `test-couches`, `test-pas-de-code-mort`, `test-pas-de-pansement`, `test-chartes-lisibles`, `test-chiffre-dans-la-case`, `test-nom-cause`, `test-aucune-fleche`, `test-toujours-un-retour`, `test-une-seule-recherche`, `test-todo-sans-titre-menteur` à 0 ; `tiretsDuLot` vide.

## La revue indépendante

Jouée une fois (le skill `revue-des-oublis`), sur `2809351bd..31db236ff`, une fois la demande, les inventaires et « ce que chaque modification peut casser ailleurs » écrits. Chaque trouvaille a été relue dans le code avant d'être corrigée ou écartée.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| la mémoire du dépôt (`node scripts/verifier-memoire.mjs`) | `ARCHITECTURE.md` renvoyait à `metiers.mjs`, retiré : la poussée aurait été refusée | vrai, lu par `node scripts/verifier-memoire.mjs` (« chemin inexistant ») : la ligne renvoie au script qui reste ; vert ensuite |
| le mode d'emploi de l'assistant (`git grep -n -i "métier" -- src/lib/fiches-mode-emploi`) | la fiche de l'hivernage apprenait la ligne à tous ; aucune fiche pour « Votre métier » | vrai, lu dans `src/lib/fiches-mode-emploi/paysage.ts:889` : la réserve dit les trois métiers ; fiche `reglages-metier` neuve, sa question dans `test-mode-emploi.ts` |
| les suites qui jouent « Passer » (`git grep -n 'Passer' -- 'scripts/*-e2e.ts'`) | la règle neuve n'était jouée par aucune suite, et elle vivait dans l'écran | vrai, lu dans `src/app/creer-un-compte/page.tsx:180` : la règle descend dans `reponsesPassees` (`src/lib/creation-compte.ts`), avec ses cas, rouges sur la règle cassée exprès ; `test-creer-son-compte-e2e.ts` passe un métier choisi et vérifie le bandeau vide au retour |
| la forme juridique réécrite (`git grep -n "À écrire vous-même\|Forme juridique" -- 'scripts/*-e2e.ts'`) | aucune suite n'ouvrait sa liste ni « Autre » | vrai, la recherche ne rendait qu'une lecture de texte : `scripts/test-forme-juridique-e2e.ts`, neuve, 4 cas verts (la forme entourée, SASU écrit et relu, « Autre » et GAEC, la case qui se referme) |
| les écrans regardés, contre les écrans touchés (`npm run niveau` pour les écrans, `grep -n "regard" docs/lot-metier-de-l-entreprise.md` pour ce qui était dit vu) | seul Mon entreprise était dit regardé | vrai : la question de la création du compte, la fiche en plombier puis sans métier, les trois listes ouvertes, regardées (`npm run voir`, captures) ; les titres dorés mesurés dans le navigateur sur cinq écrans ; ce qui n'a pas pu l'être est dit « pas vérifié » plus haut |
| le même dessin ailleurs (`git grep -n 'overflow-hidden rounded-\[10px\]' -- src`) | la liste de l'indicatif du téléphone était une troisième copie | vrai, lu dans `src/app/reglages/identite/ChampTelephone.tsx:115-143` : `ListeDeroulante` partagée ; les lignes de l'indicatif passent de 44 à 46 points |
| le même style écrit autrement (`git grep -n 'letterSpacing: "0.12em"' -- src`) | quatre titres dorés sans `fontFamily` échappaient à ma recherche | vrai, lu dans `FeuilleDesCategories.tsx:46`, `Organigramme.tsx:109` et `:200`, `LePlanDuJardin.tsx:659` : les quatre lisent `styleTitreDePaquet` ; un `<p>` hérite déjà de la police du corps (`src/app/globals.css:94`) |
| ce que la planche remettait au code (`git grep -n "2026-87\|NAF 2025" -- src scripts TODO.md`) | la NAFA change le 1er janvier 2027, rien ne le disait | vrai, `git grep` ne rendait rien : écrit en tête de `src/lib/metiers.ts` et dans `TODO.md` ; l'annexe de l'arrêté ne se lit pas en fichier d'ici (recherche faite, Légifrance refuse les robots), les noms montrés n'en dépendent pas |
| « Tout est prêt » (`grep -n "metier" src/lib/recapitulatif-compte.ts`) | le métier n'y revient pas | écarté, lu dans `src/lib/recapitulatif-compte.ts:128-133` : sa planche du 26 octobre fixe ce que chaque ligne dit ; y ajouter le métier change ce que l'écran montre, donc se dessine d'abord (`CLAUDE.md` §3 bis) : à lui, `TODO.md` |
| les documents des planches (`sed -n 68p docs/lot-planche-metier-en-bandeau.md`) | ils disaient encore le code « ouvert » | vrai : les deux lignes barrées et datées, pages régénérées (`node scripts/md-en-page.mjs`) |
| le chemin du vide (`sed -n 360,375p src/app/reglages/identite/IdentiteClient.tsx`) | le commentaire parlait d'une « case vidée » qu'aucun écran n'offre | vrai, lu dans `src/lib/metiers.ts:314` : le commentaire dit « Passer » seul, et que Mon entreprise n'a pas ce geste ; le cas en base est renommé (la porte du dépôt l'accepte) ; le geste lui-même est laissé à lui (`TODO.md`) |
| ce qu'elle n'a pas pu vérifier | l'allure des écrans, le résultat des suites, le texte de la NAFA 2025 | la session : les écrans regardés et mesurés (plus haut), les suites jouées (« Les tests ») ; la NAFA 2025 reste ouverte, `TODO.md` |

## Les tests

| Suite | Résultat |
|---|---|
| `test-metiers.ts` | vert ; rouge quand un code de Plombier est faussé, puis vert |
| `test-hivernage.ts` | vert ; rouge avant le code (2 échecs) |
| `test-creation-compte.ts` | 25 sur 25 ; rouge (1) sur la règle de « Passer » cassée exprès |
| `test-recapitulatif-compte.ts`, `test-exercice.ts`, `test-mode-emploi.ts` | 7, 4, 39 : verts |
| `test-metier-db.ts`, sous `atlas_app` | 18 cas verts ; 16 rouges avant le code |
| 15 autres suites en base : `test-hivernage-db` (23), `test-compte-neuf-numerote-db`, `test-essai-par-siren-db` (7), `test-siret-au-registre-db`, `test-porte-reglages-neufs-db`, `test-impaye-db` (5), `test-decennale-mediateur-db` (5), `test-porte-aucune-saisie-ne-tombe-db`, `test-essai-avec-carte-db` (7), `test-prix-poses-db`, `test-adhesion-du-rendu-db`, `test-essai-lecture-seule-db`, `test-lecture-d-ecran-db`, `test-identite-entreprise` (9), `test-reglages-repo` (14) | toutes vertes |
| suites navigateur, première série (19 motifs, 24 suites) | 22 sur 24 : mon cas du bandeau refermé (corrigé, plus haut) et le rouge connu de `test-fiche-client-e2e` (« un nom de la liste ouvre sa fiche », rouge sur `main` aussi, `TODO.md`) |
| suites navigateur, seconde série après la revue (14 motifs, 20 suites) | 19 sur 20 ; mes trois suites vertes (`test-metier-de-l-entreprise-e2e` 6 sur 6, `test-forme-juridique-e2e` 4 sur 4, `test-creer-son-compte-e2e` avec « Passer ») ; `test-fiche-client-e2e` vert cette fois ; rouge : `test-dossiers-arrosage-e2e` |
| `test-dossiers-arrosage-e2e`, rejouée seule | verte (8 sur 8), puis rouge (6 cas) : intermittente. Sur le commit de `main` d'où part la branche (`67822c5b2`), trois essais verts ; ni le test ni l'écran ne diffèrent entre les deux (`git diff 67822c5b2 -- scripts/test-dossiers-arrosage-e2e.ts src/app/paysage/dossiers-arrosage src/app/loading.tsx` : 0 ligne). La sonde a trouvé la cause dans le test (plus haut) ; corrigée, verte 5 fois sur 5 |

La batterie (`npm run verifier:avant-livraison`, niveau 3 : les migrations 0269 et 0270) n'est pas jouée : elle attend son « oui », une seule fois pour les trois lots de la branche.

## La mesure

- trouvé par la revue : 11
- trouvé par le patron après livraison : 0

Et deux défauts trouvés par les suites elles-mêmes : le bandeau collé au bord du haut (ma suite, avant la revue), et la lecture trop tôt de la suite des dossiers d'arrosage (après la revue).

## Ce qui reste ouvert

| | Qui |
|---|---|
| la batterie unique des trois lots de la branche, puis `main` | la session, sur son « oui » |
| un métier ou un nom à changer | lui, s'il le veut |
| ~~la recherche dans la liste ; le métier sur « Tout est prêt » ; un geste pour revenir à « pas répondu »~~ | tranché le 27 décembre 2026 (plus bas) |
| la NAFA 2025, en vigueur le 1er janvier 2027 : reprendre les codes de `src/lib/metiers.ts` quand l'annexe de l'arrêté se lit en fichier | une session |
| **vu en passant, préexistant** : la table `entreprises` n'a pas de RLS (`docs/audit-2026-10-etape-2.md`, « ouvert » depuis octobre) | sa réponse : *« non, tu vas le faire toi »* : son propre lot, `docs/lot-verrou-des-entreprises.md` |

## Ses réponses du 27 décembre 2026, et la recherche codée

> Pas besoin de le dessiner. Et pas besoin de l'ajouter non plus. Pour la 2, on fait rien. Pour la 3, oui, tu peux mettre une barre de recherche si tu veux. Et pour la 4, non, tu vas le faire toi.

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| le métier sur « Tout est prêt » | **refusé**, rien codé | sa réponse ; `TODO.md` |
| revenir à « pas répondu » dans Mon entreprise | **refusé**, rien codé | sa réponse ; `TODO.md` |
| la recherche dans la liste | **fait** : la barre de l'appli (`ChampRecherche`) en tête de la liste ouverte, à la création du compte et dans Mon entreprise. Un nom répond quand il contient ce qu'il tape, accents et majuscules ignorés (`normaliserPourRecherche`, la règle de toutes les recherches de l'appli, reprise, pas recopiée) ; une famille sans nom trouvé perd son titre ; « Autre métier » reste en dernier ; la barre se vide quand la liste se referme | `src/lib/recherche-metier.ts`, `BandeauDeroulant.tsx`, `BandeauDesMetiers.tsx` ; `npx tsx scripts/test-metiers.ts` (6 cas neufs, rouges avant le code, « is not a function ») ; `test-metier-de-l-entreprise-e2e` (7 sur 7, dont « plom », « zz » et la liste rouverte entière) ; regardée dans Mon entreprise et sur la création du compte, fond sombre compris |
| le verrou du tableau des entreprises | son propre lot | `docs/lot-verrou-des-entreprises.md` |

**Fait autrement, et pourquoi** : la règle vit dans `src/lib/recherche-metier.ts` et non dans `src/lib/metiers.ts`, parce que le script de la planche (`appli/scripts/metier-de-l-entreprise/composer-bandeau.mjs`) lit `metiers.ts` avec Node seul, qui ne suit pas les imports `@/` de l'appli : y importer `normaliserPourRecherche` l'aurait cassé. Vérifié après coup : `node appli/scripts/metier-de-l-entreprise/composer-bandeau.mjs` s'arrête sur ses arguments manquants, l'import se résout.

**Ce que la recherche a supprimé** : rien, et c'est voulu. Elle ajoute un geste ; la liste des groupes, que `BandeauDesMetiers.tsx` composait lui-même, vient désormais de `metiersTrouves`, qui la rend entière quand rien n'est tapé (le cas « rien de tapé » le tient).

**Vu en passant, hors lot** : `src/lib/acces-comptable.ts:145` (`pourChercher`) replie les accents à sa façon au lieu de `normaliserPourRecherche` ; `src/lib/arrosage/choix-de-pieces.ts:72` ne les replie pas. Non touchés : ce sont d'autres écrans, et leur changement changerait ce qu'ils trouvent.

Suites jouées après la recherche : `npm run test:e2e -- --seulement "metier-de-l-entreprise,creer-son-compte,forme-juridique,fin-d-exercice,barre-enregistrer"` : 5 sur 5 ; `npx tsx scripts/test-mode-emploi.ts` : 39 sur 39 (la fiche « Dire mon métier » apprend la barre) ; `npx tsc --noEmit`, ESLint, `test-une-seule-recherche`, `test-pas-de-doublon`, `garde-doublons`, `test-couches`, `test-pas-de-code-mort`, `test-pas-de-pansement`, `test-chartes-lisibles`, `test-aucune-fleche` : à 0.

Sources de la NAFA 2025 : [Décret n° 2026-87 du 13 février 2026](https://www.legifrance.gouv.fr/jorf/id/JORFTEXT000053482499), [la publication de l'arrêté par la DGE](https://www.entreprises.gouv.fr/la-dge/actualites/publication-de-larrete-precisant-les-activites-relevant-du-secteur-de-lartisanat), [la réforme expliquée par une chambre de métiers](https://cma-nouvelleaquitaine.fr/ressources/reforme-nafa-2027).
