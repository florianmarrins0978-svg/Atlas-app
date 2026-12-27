# Son métier, et la ligne de l'hivernage réservée aux métiers du jardin (27 décembre 2026)

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| « Mets-le à la création du compte » | **fait** : une question juste après le nom de l'entreprise, « 6 sur 21 », qui se passe | `src/lib/creation-compte.ts` (la question `metier`), `src/app/creer-un-compte/page.tsx` ; `test-creation-compte.ts`, `test-creer-son-compte-e2e.ts` |
| « un bandeau déroulant avec paysagiste, élagueur, jardinier et tu mets tous les autres métiers artisans. Tu les nommes tous. » | **fait** : 235 choix nommés, les trois du jardin en tête, quatre familles, « Autre métier » en dernier ; le même bandeau dans Mon entreprise, sous le nom | `src/lib/metiers.ts`, `src/components/atlas/reglages/BandeauDesMetiers.tsx` ; `test-metiers.ts`, `test-metier-de-l-entreprise-e2e.ts` |
| « Faut la resserve au paysagiste et Elageur », « Oui pour le jardinier 2 oui » | **fait** : la ligne « Ajouter son hivernage » pour un paysagiste, un élagueur, un jardinier, et pour un compte qui n'a pas répondu ; aucune pour un autre métier | `porteDeLHivernage(su, metier)`, `src/lib/hivernage.ts` ; `test-hivernage.ts`, `test-metier-db.ts` |
| « Je veux des teste en base réel […] avec plusieurs situation » | **fait** : 17 cas sous `atlas_app`, sur une base montée (la création du compte, Mon entreprise, deux entreprises, la fiche d'un client arrosé selon trois métiers, une entreprise née hors de la porte, l'export) | `scripts/test-metier-db.ts` |
| « rien n'ai passer ailleurs » | **joué** : les appelants de chaque fonction touchée, les suites en base et navigateur des écrans touchés (chiffres plus bas) | « Ce que chaque modification peut casser ailleurs » |
| « pas de doublon pas de rustine » | **fait** : une seule liste (la copie de la planche retirée), un seul bandeau (deux copies fondues), un seul style de titre (six copies pointées sur un) | « Ce que la correction a supprimé » |

## Ce que la correction a supprimé

- `appli/scripts/metier-de-l-entreprise/metiers.mjs` : la liste de la planche. La planche lit désormais celle de l'appli (`src/lib/metiers.ts`) ; garder les deux aurait fait deux listes qui divergent au premier métier ajouté.
- `appli/scripts/metier-de-l-entreprise/verifier-metiers.mjs` : son contrôle contre la NAFA vit dans `scripts/test-metiers.ts`, sur une copie du fichier officiel (`scripts/fixtures/nafa-rev2.csv`), et se joue avec les autres suites.
- La liste déroulante recopiée dans `ChampFormeJuridique.tsx` et `ChampFinDExercice.tsx` (le bouton, le chevron, la liste, ses lignes, leur état ouvert) : les deux, et le métier, passent par `BandeauDeroulant`.
- Six copies du style des titres de paquet (`color: colors.or, letterSpacing: "0.12em", fontFamily: font.body, fontWeight: 600`), dans `AvanceImmediateDeLaFacture`, `AvanceImmediateDuClient`, `banque/page`, `facture-electronique/page`, `GrillesPrixClient`, `CatalogueClient` : elles lisent `styleTitreDePaquet`, que les titres de famille du bandeau lisent aussi. Les valeurs sont les mêmes : rien ne bouge à l'écran.
- Dans « Passer » de la création du compte, le cas particulier de l'attestation : une règle (toute question sans cases efface sa réponse sous son nom) couvre l'attestation et le métier.
- Sur la fiche, la seconde lecture de l'entreprise (l'avance immédiate la relisait) : une seule, avec le reste.

## Ce qui a été fait autrement, et pourquoi

- **La carte de la fiche reste montée sans la ligne.** Retirer la ligne à un plombier aurait aussi retiré la question qu'un devis accepté « arrosage automatique » pose d'elle-même, si la carte restait attachée à la ligne. Sa planche dit le contraire (« Un devis accepté qui dit « arrosage automatique » lui pose quand même la question ») : `ArrosageDuClient` se monte dès que l'état d'arrosage est lu, et sa question de ligne devient `null`.
- **Un nom hors de la liste est refusé par le serveur**, pas seulement absent de l'écran : une action serveur reçoit ce qu'on lui envoie, et un nom inconnu ne se reconnaîtrait jamais par la règle de la ligne.
- **Aucune contrainte CHECK en base** sur la liste : ajouter un métier demanderait une migration à chaque fois ; la règle vit dans `src/lib/metiers.ts` (`CLAUDE.md` §3), et l'écriture n'a que deux portes, qui l'appliquent toutes deux.
- **Pas de recherche dans la liste** : sa planche n'en avait pas. Laissé à lui (`TODO.md`).

## La demande

> Très bien code ça et
> Vérifie qu'il n'y a pas de doublon pas de rustine tout soit corriger à la racine
> Je veux des teste en base réel pour vérifier avec plusieurs situation que tout fonctionne et rien n'ai passer ailleurs
> Corrige à chaque problème et revérifie que ça fonctionne

Sur sa planche (`appli/soignee/metier-en-bandeau.html`, `docs/lot-planche-metier-en-bandeau.md`), née de *« Mets-le à la création du compte et mets un bandeau déroulant avec paysagiste, élagueur, jardinier et tu mets tous les autres métiers artisans. Tu les nommes tous. »*, et de ses réponses d'avant : *« Faut la resserve au paysagiste et Elageur mais comment faire ? »*, puis *« Oui pour le jardinier 2 oui »* (la ligne pour le jardinier aussi ; un compte qui n'a pas répondu la garde).

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot | `git diff --name-only 2809351bd HEAD` | 40 |
| écrans atteints par la branche (les trois lots) | `npm run niveau` | 88 |
| métiers du bandeau | `node --input-type=module -e 'import {METIERS} from "./src/lib/metiers.ts"; console.log(METIERS.length)'` | 235 |
| activités de la NAFA, et celles que la liste couvre | `npx tsx scripts/test-metiers.ts` | 490, dont 376 couvertes |
| appelants de `porteDeLHivernage` dans l'appli | `grep -rn "porteDeLHivernage(" src \| grep -v "export function"` | 1 : `src/app/clients/[id]/page.tsx` |
| appelants de `mettreAJourEntreprise` dans l'appli | `grep -rln "mettreAJourEntreprise(" src` | 10 fichiers |
| appelants de `creerSonCompte` | `grep -rln "creerSonCompte(" src scripts` | 18 : 2 dans `src/`, 16 suites |
| écrans qui montent la carte de l'hivernage | `grep -rn "<ArrosageDuClient" src` | 1 |
| copies du style des titres de paquet | `git grep -n 'letterSpacing: "0.12em", fontFamily: font.body, fontWeight: 600' 2809351bd -- src` puis la même sur le lot | 7 avant, 1 après (`styleTitreDePaquet`) |
| listes déroulantes du même dessin | `grep -rn 'nom="bas"' src` | 1 après (`BandeauDeroulant`) ; les 7 autres chevrons sont d'autres gestes (une liste native, un dépliant, un accordéon), lus |
| suites navigateur qui touchent les écrans du lot | `grep -ln "Forme juridique\|fin-d-exercice\|bandeau-metier\|question-hivernage\|porte-hivernage\|creer-un-compte\|reglages/identite" scripts/*-e2e.ts` | 14 |
| suites navigateur des six écrans dont le style de titre a changé de source | `grep -ln "AvanceImmediate\|/catalogue\|reglages/banque\|reglages/prix\|facture-electronique\|clients/\${" scripts/*-e2e.ts` | 28 |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| `entreprises.metier`, migration 0266 (texte, nullable, sans défaut) | `grep -rn "FORCE ROW LEVEL SECURITY" drizzle/ \| grep entreprises` : aucune ; la migration n'écrit aucune ligne (`ADD COLUMN IF NOT EXISTS`) | `grep -rn "entreprises\.metier\|metier:" src/server` : le schéma, les deux dépôts ; l'export lit la ligne entière (`exporterEntreprise`) | `DATABASE_URL="$DATABASE_ADMIN_URL" npm run db:migrate` puis `information_schema.columns` : nullable, sans défaut ; `npx tsx scripts/test-metier-db.ts` (l'export porte « Maçon ») |
| `porteDeLHivernage(su, metier)` | `grep -rn "METIERS_DU_JARDIN" src` : une seule définition, une seule lecture | `grep -rn "porteDeLHivernage(" src scripts` : la fiche, `test-hivernage.ts`, `test-hivernage-db.ts`, `test-metier-db.ts` | `npx tsx scripts/test-hivernage.ts` (rouge d'abord, 2 échecs, puis vert) ; `npx tsx scripts/test-hivernage-db.ts` ; `npx tsx scripts/test-metier-de-l-entreprise-e2e.ts` |
| la fiche : une lecture de l'entreprise, la carte montée sans la ligne | `grep -rn "getEntreprise(ctx)" "src/app/clients/[id]/page.tsx"` : 1 | `grep -rn "<ArrosageDuClient" src` : 1 | `test-fiche-client-e2e`, `test-porte-de-l-hivernage-e2e`, `test-hivernage-devis-accepte-e2e`, `test-metier-de-l-entreprise-e2e` (résultats plus bas) |
| `metierEnBase` et `MetierInconnuError` à l'écriture | `grep -rn "SiretMalFormeError" src/app` : le même chemin de refus, rendu en valeur de retour (`actions.ts`) | `grep -rln "mettreAJourEntreprise(" src` : 10 fichiers, aucun autre n'envoie `metier` (`grep -rn "metier" src/app --include=actions.ts`) | `npx tsx scripts/test-metier-db.ts` (Astronaute refusé, la valeur gardée ; le téléphone changé laisse le métier) |
| `creerSonCompte` : le métier dans la saisie | `grep -n "metierEnBase" src/server/repositories/creation-compte.ts` : contrôlé avant toute écriture | `grep -rln "creerSonCompte(" src scripts` : 18 | `npx tsx scripts/test-metier-db.ts` (six cas, dont le refus sans compte créé) ; `test-compte-neuf-numerote-db`, `test-essai-par-siren-db`, `test-siret-au-registre-db`, `test-porte-reglages-neufs-db`, `test-impaye-db` (résultats plus bas) |
| la question `metier` de la création du compte, et « Passer » | `grep -n "question.champs\|question.attestation" src/app/creer-un-compte/page.tsx` : la règle de « Passer » couvre l'attestation | `grep -rln "questionsApplicables\|totalAnnonce" src scripts` | `npx tsx scripts/test-creation-compte.ts` (24 réussis) ; `npx tsx scripts/test-recapitulatif-compte.ts` (7 réussis) ; `test-creer-son-compte-e2e` |
| `BandeauDeroulant` (forme juridique, fin d'exercice, métier) | `grep -rn 'nom="bas"' src` : aucun autre bandeau du même dessin | `grep -rln "BandeauDeroulant\|BandeauDesMetiers" src` : 6 fichiers | `test-fin-d-exercice-e2e`, `test-barre-enregistrer-e2e`, `test-metier-de-l-entreprise-e2e`, `test-creer-son-compte-e2e` ; Mon entreprise regardée, le bandeau ouvert photographié |
| `styleTitreDePaquet` | `grep -rn 'letterSpacing: "0.12em", fontFamily: font.body, fontWeight: 600' src` : 1 | `grep -rln "styleTitreDePaquet" src` : 8 fichiers | `npx tsc --noEmit` ; `test-catalogue-mes-mots-e2e`, `test-cases-reglables-e2e`, `test-retours-reglages-e2e`, `test-fiche-client-e2e` (résultats plus bas) |
| la liste de la planche retirée, la planche sur `src/lib/metiers.ts` | `grep -rn "metiers.mjs\|verifier-metiers" . --include=*.md --include=*.mjs --include=*.ts` : plus que l'histoire des documents de la planche, annotée | `appli/scripts/metier-de-l-entreprise/composer-bandeau.mjs` seul | `node appli/scripts/metier-de-l-entreprise/composer-bandeau.mjs` : l'import se résout (arrêt sur ses arguments manquants) |

Et partout : `npx tsc --noEmit` à 0 ; `test-pas-de-doublon`, `garde-doublons`, `test-couches`, `test-pas-de-code-mort`, `test-pas-de-pansement`, `test-chartes-lisibles`, `test-chiffre-dans-la-case`, `test-nom-cause`, `test-aucune-fleche`, `test-toujours-un-retour`, `test-une-seule-recherche`, `test-todo-sans-titre-menteur` à 0 ; `tiretsDuLot` vide.
