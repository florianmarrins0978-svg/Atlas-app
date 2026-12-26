# La sauvegarde sans l'audio des dictées transcrites

26 décembre 2026.

## Le verdict

| | Verdict | Ce que la correction a supprimé | Fichier |
|---|---|---|---|
| « Télécharger mes données » (tous les clients d'un coup) | **Corrigé** : l'audio d'une dictée transcrite ne part plus ; ses mots restent dans `donnees.json` (table `notes_vocales`) | l'ajout sans condition de chaque audio à l'archive ; le paragraphe « un enregistrement audio absent est NORMAL » de `fichiers-absents.txt` et son commentaire, devenus faux | `src/server/repositories/export-entreprise.ts`, `src/app/api/mes-donnees/route.ts` |
| Le dossier d'un client | **Rien à changer** : il n'a jamais emporté d'audio, seulement les PDF des devis, factures, fiches et avoirs (`piecesOuvertes`) | rien : aucun audio n'y entrait | `src/app/api/clients/[id]/dossier/route.ts` |
| L'audio d'une dictée sans mots (transcription échouée, en cours, jamais lancée, texte simulé) | **Fait autrement que la demande, à ton choix** : il part encore, car c'est la seule trace de ce qui a été dit. Un mot de toi et il part aussi | | `src/server/repositories/export-entreprise.ts` |

## La demande

*« Lorsque lon télécharge toute les données ça sert a rien de prendre les notes vocal, ne les télécharge plus lorsque lon télécharge un client ou tout les clients d'un coup »*

## Les inventaires

| Liste | Commande | Nombre |
|---|---|---|
| fichiers du lot | `git diff --name-only origin/main` | 7, ce document compris |
| archives .zip que l'appli fabrique | `git grep -l "fluxDeLArchive" -- src` | 3 routes (mes données, dossier d'un client, .zip du comptable) et leur bibliothèque |
| appelants de l'export complet | `git grep -n "exporterEntreprise(" -- src` | 1 : `src/app/api/mes-donnees/route.ts:104` |
| lecteurs de l'état d'une dictée | `git grep -l "etatTranscription(" -- src` | 3 : les écrans Transcription et Informations, et l'export |
| suites qui emploient l'export | `git grep -l "exporterEntreprise\|mes-donnees" -- scripts` | 17 ; 3 nomment une note vocale : `test-export-entreprise.ts`, deux suites navigateur (une adresse de page) et `prechauffer.mjs` (un commentaire) |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui l'emploie | Ce qui y a été joué |
|---|---|---|---|
| l'audio d'une dictée transcrite retiré de l'archive | `git grep -l "fluxDeLArchive" -- src` : le dossier d'un client et le .zip du comptable ne prennent aucun audio | `git grep -n "exporterEntreprise(" -- src` : la seule route `mes-donnees` | `test-export-entreprise.ts` : 13 sur 13, rouge d'abord (« l'audio d'une dictée transcrite part encore ») ; `test-mes-donnees-e2e.ts` : 1 sur 1, l'archive ouverte et conforme |
| la règle de l'état d'une dictée, réemployée | `git grep -l "etatTranscription(" -- src` : la même lecture que les deux écrans, sans copie | `git grep -l "etatTranscription(" -- src` : les deux écrans, inchangés | `test-etat-transcription.ts` : 10 sur 10 ; `test-pas-de-doublon.ts` vert |
| le LISEZ-MOI et `fichiers-absents.txt` | `git grep -n -i "enregistrements et vos PDF\|fichiers-absents" -- "*.md"` : `ARCHITECTURE.md` et `PROJECT_STATE.md` corrigés | `git grep -n "LISEZ_MOI\|fichiers-absents" -- src` : la seule route `mes-donnees` ; aucun écran ne les montre | `test-mes-donnees-e2e.ts` : 1 sur 1 ; `garde-tirets.mjs` vert |

Et partout : `npx tsc --noEmit` sans erreur ; `test-couches.ts`, `test-pas-de-pansement.ts`, `test-pas-de-code-mort.ts` verts.

## La revue indépendante

Jouée une fois sur le diff (`revue-des-oublis`). Chaque trouvaille a été relue dans le code.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| sa demande, phrase par phrase (`sed -n 808,817p src/server/repositories/export-entreprise.ts`) | l'exception des dictées sans mots n'est pas dans sa demande | gardée et soumise, lu dans `docs/lot-sauvegarde-analyse.md:151` (« Ne se régénère JAMAIS : notes vocales non transcrites ») : le retirer perd ce qui a été dit ; à toi de trancher |
| la mémoire du dépôt (`sed -n 877,882p ARCHITECTURE.md`) | `ARCHITECTURE.md` disait encore « l'audio absent est le cas normal » | vrai, lu à `ARCHITECTURE.md:877` : réécrit |
| la mémoire du dépôt (`sed -n 4257p PROJECT_STATE.md`) | « les photos, les enregistrements et les PDF » | vrai, lu à `PROJECT_STATE.md:4257` : réécrit |
| la mémoire du dépôt (`git diff --stat`) | ni `CHANGELOG.md` ni ce document | vrai, `git diff --stat` ne montrait aucun document : l'entrée du 26 décembre de `CHANGELOG.md` et ce document écrits |
| le niveau (`npm run niveau`) | la suite navigateur de la route pas déclarée jouée | vrai : `test-mes-donnees-e2e.ts` jouée, 1 sur 1 |
| ce qu'elle n'a pas pu vérifier | la suite base (elle écrit en base) ; un ménage qui échouerait après une insertion tombée | joué : `test-export-entreprise.ts`, 13 sur 13 ; le ménage referme d'abord la transaction (`ROLLBACK`) |

## La mesure

- trouvé par la revue : 4
- trouvé par le patron après livraison : 0

## La batterie

Niveau 3 (une route d'API) : `npm run verifier:avant-livraison` attend ton oui. Pas encore sur `main`.
